<template>
    <div>
        <h3 class="text-subtitle-1 font-weight-medium mb-1">{{ title }}</h3>

        <settings-row :title="$t('Panels.MmuPanel.MmuMaintenanceDialog.Enable')" dense>
            <v-switch
                v-model="ledsEnable"
                :label="$t('Panels.MmuPanel.MmuMaintenanceDialog.Enable')"
                hide-details
                class="mt-0 pt-0" />
            <v-switch
                v-model="ledsAnimation"
                :label="$t('Panels.MmuPanel.MmuMaintenanceDialog.Animation')"
                hide-details
                class="mt-0 pt-0 ml-5" />
        </settings-row>
        <settings-row
            v-if="existsEntryLed"
            :title="$t('Panels.MmuPanel.MmuMaintenanceDialog.EntryLeds')"
            :sub-title="$t('Panels.MmuPanel.MmuMaintenanceDialog.EntryLedsDescription')"
            dense>
            <v-select v-model="entryEffect" :items="options" hide-details outlined dense />
        </settings-row>
        <settings-row
            v-if="existsExitLed"
            :title="$t('Panels.MmuPanel.MmuMaintenanceDialog.ExitLeds')"
            :sub-title="$t('Panels.MmuPanel.MmuMaintenanceDialog.ExitLedsDescription')"
            dense>
            <v-select v-model="exitEffect" :items="options" hide-details outlined dense />
        </settings-row>
        <settings-row
            v-if="existsStatusLed"
            :title="$t('Panels.MmuPanel.MmuMaintenanceDialog.StatusLeds')"
            :sub-title="$t('Panels.MmuPanel.MmuMaintenanceDialog.StatusLedsDescription')"
            dense>
            <v-select v-model="statusEffect" :items="statusOptions" hide-details outlined dense />
        </settings-row>

        <v-divider class="my-3" />
    </div>
</template>

<script lang="ts">
import Component from 'vue-class-component'
import { Mixins, Prop } from 'vue-property-decorator'
import BaseMixin from '@/components/mixins/base'
import MmuMixin from '@/components/mixins/mmu'
import { convertName, toBoolean } from '@/plugins/helpers'
import type { MmuLedsStatus } from '@/types/klipper/happyHare'

@Component
export default class MmuMaintenanceStateDialogLeds extends Mixins(BaseMixin, MmuMixin) {
    @Prop({ type: String, required: true }) readonly unitName!: string
    @Prop({ type: Number, default: null }) readonly unitIndex!: number | null

    get title() {
        return `MMU Leds - ${convertName(this.unitName)}`
    }

    get mmuLeds(): Partial<MmuLedsStatus> {
        const key = `mmu_leds ${this.unitName}`

        return (this.$store.state.printer[key] as Partial<MmuLedsStatus> | undefined) ?? {}
    }

    get mmuLedsSettings(): Record<string, unknown> {
        const key = `mmu_leds ${this.unitName}`

        return this.$store.state.printer.configfile?.settings?.[key] ?? {}
    }

    /** A string option of the mmu_leds settings */
    ledsSetting(name: string, fallback: string): string {
        const value = this.mmuLedsSettings[name]

        return typeof value === 'string' ? value : fallback
    }

    get ledsEnable() {
        return toBoolean(this.mmuLeds.enabled ?? 'False')
    }

    set ledsEnable(newVal: boolean) {
        this.updateLedSettings('ENABLE', newVal ? '1' : '0')
    }

    get ledsAnimation(): boolean {
        return toBoolean(this.mmuLeds.animation ?? 'False')
    }

    set ledsAnimation(newVal: boolean) {
        this.updateLedSettings('ANIMATION', newVal ? '1' : '0')
    }

    get existsEntryLed() {
        return this.ledsSetting('entry_leds', '') !== ''
    }

    get entryEffect(): string {
        return this.mmuLeds.entry_effect ?? 'off'
    }

    set entryEffect(newVal: string) {
        this.updateLedSettings('ENTRY_EFFECT', newVal)
    }

    get existsExitLed() {
        return this.ledsSetting('exit_leds', '') !== ''
    }

    get exitEffect(): string {
        return this.mmuLeds.exit_effect ?? this.ledsSetting('exit_effect', 'off')
    }

    set exitEffect(newVal: string) {
        this.updateLedSettings('EXIT_EFFECT', newVal)
    }

    get existsStatusLed() {
        return this.ledsSetting('status_leds', '') !== ''
    }

    get statusEffect(): string {
        return this.mmuLeds.status_effect ?? this.ledsSetting('status_effect', 'off')
    }

    set statusEffect(newVal: string) {
        this.updateLedSettings('STATUS_EFFECT', newVal)
    }

    get options() {
        return [
            { value: 'off', text: this.$t('Panels.MmuPanel.MmuMaintenanceDialog.LedOptions.Off') },
            { value: 'gate_status', text: this.$t('Panels.MmuPanel.MmuMaintenanceDialog.LedOptions.GateStatus') },
            { value: 'filament_color', text: this.$t('Panels.MmuPanel.MmuMaintenanceDialog.LedOptions.FilamentColor') },
            { value: 'slicer_color', text: this.$t('Panels.MmuPanel.MmuMaintenanceDialog.LedOptions.SlicerColor') },
        ]
    }

    get statusOptions() {
        const options = [...this.options]
        options.push({ value: 'on', text: this.$t('Panels.MmuPanel.MmuMaintenanceDialog.LedOptions.On') })

        return options
    }

    updateLedSettings(attribute: string, value: string) {
        const unit = this.unitIndex === null ? '' : ` UNIT=${this.unitIndex}`

        this.doSend(`MMU_LED${unit} QUIET=1 ${attribute}=${value}`)
    }
}
</script>
