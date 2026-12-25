<template>
    <v-row :class="{ 'bt-1': borderTop }" class="px-6">
        <v-col class="d-flex align-center shrink pr-0">
            <v-tooltip v-if="warnings.length" top>
                <template #activator="{ on, attrs }">
                    <v-icon color="warning" v-bind="attrs" v-on="on">{{ mdiAlert }}</v-icon>
                </template>
                <span>{{ warnings.join('\n') }}</span>
            </v-tooltip>
            <v-icon v-else color="success">{{ mdiCheckCircle }}</v-icon>
        </v-col>
        <v-col class="d-flex align-center">
            <span class="mr-3 text-subtitle-1 font-weight-bold">{{ toolName }}</span>
            <gcodefiles-panel-table-row-file-metadata-filaments-badge :filament="fileFilament" />
        </v-col>
        <v-col class="d-flex align-center pr-0">
            <gcodefiles-panel-table-row-file-metadata-filaments-badge
                v-if="laneName"
                :filament="getLaneFilament(laneName)"
                :label="laneName"
                :tooltip-disabled="!getAfcLaneObject(laneName).spool_id"
                :tooltip-headline="buildAfcLaneTooltipHeadline(laneName, getLaneSpool(laneName))"
                :tooltip-text="buildAfcLaneTooltipText(laneName, getLaneSpool(laneName))"
                hide-zero-weight />
            <span v-else class="mr-3 text-subtitle-1 font-weight-bold text-uppercase text--disabled">
                {{ $t('Dialogs.StartPrint.Afc.NoLane') }}
            </span>
            <v-menu offset-y left>
                <template #activator="{ on, attrs }">
                    <v-btn v-bind="attrs" icon text ripple class="pr-0" v-on="on">
                        <v-icon>{{ mdiChevronDown }}</v-icon>
                    </v-btn>
                </template>
                <v-list>
                    <v-list-item
                        v-for="lane in afcLanes"
                        :key="lane"
                        :input-value="lane === laneName"
                        color="primary"
                        @click="changeToolMapping(lane)">
                        <gcodefiles-panel-table-row-file-metadata-filaments-badge
                            :filament="getLaneFilament(lane)"
                            :label="lane"
                            :tooltip-disabled="!getAfcLaneObject(lane).spool_id"
                            :tooltip-headline="buildAfcLaneTooltipHeadline(lane, getLaneSpool(lane))"
                            :tooltip-text="buildAfcLaneTooltipText(lane, getLaneSpool(lane))"
                            hide-zero-weight />
                        <v-icon v-if="lane === laneName" small color="primary" class="ml-2">{{ mdiCheck }}</v-icon>
                    </v-list-item>
                </v-list>
            </v-menu>
        </v-col>
    </v-row>
</template>

<script lang="ts">
import { Component, Mixins, Prop } from 'vue-property-decorator'
import BaseMixin from '@/components/mixins/base'
import { FileStateGcodefile, FileStateGcodefileFilament } from '@/store/files/types'
import AfcMixin from '@/components/mixins/afc'
import { SpoolmanSpool } from '@/types/spoolman'
import { mdiAlert, mdiCheck, mdiCheckCircle, mdiChevronDown } from '@mdi/js'
import { convertStringToArray, filamentWeightFormat, getFileFilamentColors } from '@/plugins/helpers'

@Component
export default class StartPrintDialogAfcTool extends Mixins(BaseMixin, AfcMixin) {
    mdiAlert = mdiAlert
    mdiCheck = mdiCheck
    mdiCheckCircle = mdiCheckCircle
    mdiChevronDown = mdiChevronDown

    @Prop({ required: true }) declare readonly file: FileStateGcodefile
    @Prop({ required: true }) declare readonly toolIndex: number
    @Prop({ required: false, default: false }) declare readonly borderTop: boolean

    get toolName() {
        return `T${this.toolIndex}`
    }

    get fileFilament() {
        const fileColors = getFileFilamentColors(this.file)
        const fileNames = convertStringToArray(this.file.filament_name ?? '')
        const fileTypes = convertStringToArray(this.file.filament_type ?? '')
        const fileWeights = this.file.filament_weights ?? []

        return {
            color: fileColors[this.toolIndex] ?? '#000000',
            name: fileNames[this.toolIndex] ?? '--',
            type: fileTypes[this.toolIndex] ?? '--',
            weight: fileWeights[this.toolIndex] ?? 0,
        }
    }

    get laneName() {
        const lanes = this.afc?.lanes ?? []
        const toolNameLower = this.toolName.toLowerCase()

        return lanes.find((lane: string) => {
            const laneObject = this.getAfcLaneObject(lane)
            const mappedTool = laneObject?.map ?? ''

            if (Array.isArray(mappedTool)) {
                return mappedTool.some((t: string) => t.toLowerCase() === toolNameLower)
            }

            if (typeof mappedTool === 'string') {
                return mappedTool.toLowerCase() === toolNameLower
            }

            return false
        })
    }

    get laneMaterial(): string {
        const lane = this.laneName ?? ''

        return this.getAfcLaneMaterial(lane, this.getLaneSpool(lane)) || '--'
    }

    get laneRemainingWeight(): number | undefined {
        const lane = this.laneName ?? ''

        return this.getAfcLaneRemainingWeight(lane, this.getLaneSpool(lane))
    }

    get isLaneLoaded(): boolean {
        const lane = this.getAfcLaneObject(this.laneName ?? '')

        return !!lane.load && !!lane.prep
    }

    get isFilamentTypeValid(): boolean {
        if (this.fileFilament.type === '--' || this.laneMaterial === '--') return true

        // the lane material can be more specific than the slicer type, e.g. "PLA+" or "PLA Silk"
        return this.laneMaterial.toLowerCase().includes(this.fileFilament.type.toLowerCase())
    }

    get isFilamentWeightValid(): boolean {
        // skip unknown weights, but a remaining weight of 0 is an empty spool
        if (this.fileFilament.weight === 0 || this.laneRemainingWeight === undefined) return true

        return this.fileFilament.weight < this.laneRemainingWeight
    }

    get warnings(): string[] {
        if (!this.laneName) {
            return [this.$t('Dialogs.StartPrint.Afc.NoLaneMapped', { tool: this.toolName }).toString()]
        }

        if (!this.isLaneLoaded) {
            return [this.$t('Dialogs.StartPrint.Afc.LaneNotLoaded', { lane: this.laneName }).toString()]
        }

        const warnings: string[] = []

        if (!this.isFilamentTypeValid) {
            warnings.push(
                this.$t('Dialogs.StartPrint.Afc.FilamentTypeMismatch', {
                    file: this.fileFilament.type,
                    lane: this.laneMaterial,
                }) as string
            )
        }

        if (!this.isFilamentWeightValid) {
            warnings.push(
                this.$t('Dialogs.StartPrint.Afc.FilamentWeightNotEnough', {
                    lane: this.laneName,
                    required: filamentWeightFormat(this.fileFilament.weight),
                    available: filamentWeightFormat(this.laneRemainingWeight ?? 0),
                }) as string
            )
        }

        return warnings
    }

    getLaneSpool(lane: string): SpoolmanSpool | null {
        return this.getAfcSpool(this.getAfcLaneObject(lane).spool_id ?? undefined)
    }

    getLaneFilament(lane: string): FileStateGcodefileFilament {
        const spool = this.getLaneSpool(lane)

        return {
            color: this.getAfcLaneColor(lane, spool),
            name: this.getAfcLaneFilamentName(lane, spool),
            type: this.getAfcLaneMaterial(lane, spool) || '--',
            weight: this.getAfcLaneRemainingWeight(lane, spool) ?? 0,
        }
    }

    changeToolMapping(lane: string) {
        if (lane === this.laneName) return

        const gcode = `SET_MAP LANE=${lane} MAP=${this.toolName}`
        this.$store.dispatch('printer/sendGcode', gcode)
    }
}
</script>
