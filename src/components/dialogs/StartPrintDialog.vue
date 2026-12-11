<template>
    <v-dialog
        v-model="showDialog"
        :max-width="400"
        content-class="overflow-x-hidden"
        @click:outside="closeDialog"
        @keydown.esc="closeDialog">
        <v-card>
            <start-print-dialog-thumbnail :file="file" :current-path="currentPath" />
            <v-card-title class="text-h5">{{ $t('Dialogs.StartPrint.Headline') }}</v-card-title>
            <v-card-text class="pb-0">
                <p class="body-2">
                    {{ question }}
                </p>
            </v-card-text>
            <start-print-dialog-afc v-if="afcExists" :file="file" />
            <start-print-dialog-mmu v-else-if="existsMmu" :file="file" />
            <start-print-dialog-spoolman v-else-if="existsSpoolman" :file="file" />
            <start-print-dialog-zmod v-if="afcExists" />
            <start-print-dialog-timelapse v-if="existsTimelapse" />
            <v-divider v-if="showDivider" class="my-0" />
            <v-card-actions>
                <v-tooltip v-if="afcExists" top>
                    <template #activator="{ on, attrs }">
                        <v-btn
                            icon
                            color="primary"
                            :aria-label="$t('Dialogs.StartPrint.Afc.AutoMap')"
                            :disabled="afcAutoMapDisabled"
                            v-bind="attrs"
                            @click="afcAutoMap(file)"
                            v-on="on">
                            <v-icon>{{ mdiAutoFix }}</v-icon>
                        </v-btn>
                    </template>
                    <span>{{ $t('Dialogs.StartPrint.Afc.AutoMap') }}</span>
                </v-tooltip>
                <v-spacer />
                <v-btn text @click="closeDialog">{{ $t('Buttons.Cancel') }}</v-btn>
                <v-btn
                    color="primary"
                    text
                    :disabled="printerIsPrinting || !klipperReadyForGui"
                    @click="startPrint(file.filename)">
                    {{ $t('Dialogs.StartPrint.Print') }}
                </v-btn>
            </v-card-actions>
        </v-card>
    </v-dialog>
</template>

<script lang="ts">
import { Component, Mixins, Prop, VModel, Watch } from 'vue-property-decorator'
import BaseMixin from '@/components/mixins/base'
import { FileStateGcodefile } from '@/store/files/types'
import SettingsRow from '@/components/settings/SettingsRow.vue'
import { mdiAutoFix, mdiPrinter3d } from '@mdi/js'
import { SpoolmanSpool } from '@/types/spoolman'
import AfcMixin from '@/components/mixins/afc'

@Component({
    components: { SettingsRow },
})
export default class StartPrintDialog extends Mixins(BaseMixin, AfcMixin) {
    mdiPrinter3d = mdiPrinter3d
    mdiAutoFix = mdiAutoFix

    @VModel({ type: Boolean }) showDialog!: boolean
    @Prop({ required: true, default: '' }) readonly currentPath!: string
    @Prop({ required: true }) readonly file!: FileStateGcodefile

    get existsMmu() {
        return this.$store.state.printer.mmu?.enabled && this.$store.state.printer.mmu?.gate !== -2
    }

    get existsSpoolman() {
        return this.moonrakerComponents.includes('spoolman')
    }

    get existsTimelapse() {
        return this.moonrakerComponents.includes('timelapse')
    }

    get showDivider() {
        return this.afcExists || this.existsSpoolman || this.existsTimelapse
    }

    get afcAutoMapDisabled() {
        if (this.printerIsPrinting || !this.klipperReadyForGui) return true

        return !this.file.filament_weights?.some((weight) => weight > 0)
    }

    get active_spool(): SpoolmanSpool | null {
        return this.$store.state.server.spoolman.active_spool ?? null
    }

    get question() {
        if (this.active_spool)
            return this.$t('Dialogs.StartPrint.DoYouWantToStartFilenameFilament', {
                filename: this.file?.filename ?? 'unknown',
            })

        return this.$t('Dialogs.StartPrint.DoYouWantToStartFilename', { filename: this.file?.filename ?? 'unknown' })
    }

    async startPrint(filename = '') {
        if (!filename.includes('/')) {
            filename = `${this.currentPath}/${filename}`
        }

        if (filename.startsWith('/')) {
            filename = filename.substring(1)
        }

        const tools = this.zmodTools()
        this.closeDialog()

        try {
            await this.$socket.request('printer.print.start', { filename, ...(tools ? { tools } : {}) })
            await this.$store.dispatch('switchToDashboard')
        } catch (e) {
            window.console.error(`[StartPrintDialog] Failed to start the print "${filename}"`, e)
        }
    }

    // Z-Mod: slot per used tool from lane.map ("2,,1"), passed to printer.print.start as tools
    zmodTools(): string | undefined {
        if (!this.afcExists || this.$store.state.printer.zmod_color == null) return undefined

        const used = (this.file.filament_weights ?? []).flatMap((weight, tool) => (weight > 0 ? [tool] : []))
        if (!used.length) return undefined

        const slots: string[] = Array(Math.max(...used) + 1).fill('')
        for (const tool of used) {
            const lane = this.afcLanes.find((lane) => {
                const map = this.getAfcLaneObject(lane).map
                const tools = Array.isArray(map) ? map : [map]
                return tools.some((t) => t?.toLowerCase() === `t${tool}`)
            })
            slots[tool] = lane?.replace(/\D/g, '') ?? ''
        }
        return slots.join(',')
    }

    closeDialog() {
        this.showDialog = false
    }

    @Watch('showDialog')
    onShowDialogChanged(newVal: boolean) {
        if (!newVal || !this.file || this.file.hasMetadata) return

        this.$store.dispatch('files/fetchMetadata', this.file.full_filename)
    }
}
</script>
