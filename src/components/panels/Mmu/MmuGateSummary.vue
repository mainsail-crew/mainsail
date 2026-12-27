<template>
    <v-list-item :lines="lines" :class="listItemClass">
        <v-list-item-content class="my-0">
            <div class="text-overline reduced-line-height" :class="toplineClass">{{ title }}</div>
            <v-list-item-title :class="titleClass">
                {{ name }}
            </v-list-item-title>
            <v-list-item-subtitle class="d-flex justify-space-between w-100" :class="subtitleClass">
                {{ subtitle }}
            </v-list-item-subtitle>
            <v-list-item-subtitle class="d-flex justify-space-between w-100 smaller-font">
                {{ extra }}
            </v-list-item-subtitle>
        </v-list-item-content>
    </v-list-item>
</template>

<script lang="ts">
import { Component, Mixins, Prop } from 'vue-property-decorator'
import BaseMixin from '@/components/mixins/base'
import MmuMixin, { TOOL_GATE_BYPASS } from '@/components/mixins/mmu'
import { mmuGateWeight, mmuGateWeightText } from '@/plugins/mmuGateWeight'
import { SpoolmanSpool } from '@/types/spoolman'

@Component({})
export default class MmuGateSummary extends Mixins(BaseMixin, MmuMixin) {
    @Prop({ type: Number, required: true }) readonly gateIndex!: number
    @Prop({ type: Boolean, default: false }) readonly compact!: boolean

    get gateStatus() {
        return this.getMmuGateStatus(this.gateIndex)
    }

    get gateFilament() {
        return this.getMmuGateFilament(this.gateIndex)
    }

    get lines() {
        return this.compact ? 'three' : 'two'
    }

    get title() {
        const output = []

        if (!this.compact && this.gateIndex === TOOL_GATE_BYPASS) output.push('Bypass')
        else if (!this.compact) output.push(`@${this.gateIndex}`)

        if (this.vendorText) output.push(this.vendorText)

        return output.join(' | ')
    }

    get name() {
        return this.gateFilament.name || this.spoolmanSpool?.filament?.name || this.$t('Panels.MmuPanel.Unknown')
    }

    get subtitle() {
        const output = [this.gateMaterial]
        if (this.gateTemperature > 0) output.push(`${this.gateTemperature}°C`)
        if (this.gateSpeedOverride !== 100) output.push(`Speed: ${this.gateSpeedOverride.toFixed(0)}%`)
        if (this.gateTd !== null) output.push(`${this.$t('Panels.MmuPanel.ToolTip.Td')}: ${this.gateTd}`)

        return output.join(' | ')
    }

    get extra() {
        const output = [
            this.gateSpoolId < 0
                ? this.$t('Panels.MmuPanel.ToolTip.NoSpoolId')
                : `${this.$t('Panels.MmuPanel.ToolTip.SpoolId')}: #${this.gateSpoolId}`,
        ]
        if (this.weightText) output.push(this.weightText)
        if (this.lengthText) output.push(this.lengthText)

        return output.join(' | ')
    }

    get gateMaterial() {
        return (
            this.gateFilament.material || this.spoolmanSpool?.filament?.material || this.$t('Panels.MmuPanel.Unknown')
        )
    }

    get gateTemperature() {
        return this.gateFilament.temperature
    }

    get gateSpeedOverride() {
        const speedOverrides = this.mmu?.gate_speed_override ?? []

        return speedOverrides[this.gateIndex] || 100
    }

    get gateTd() {
        if (this.gateIndex === TOOL_GATE_BYPASS) return this.mmuBypassFilament?.td ?? null

        return this.mmu?.gate_td?.[this.gateIndex] ?? null
    }

    get gateSpoolId() {
        return this.gateFilament.spoolId
    }

    get spoolmanSpool(): SpoolmanSpool | null {
        return this.$store.getters['server/spoolman/getSpool'](this.gateSpoolId)
    }

    get vendorText() {
        return (
            this.spoolmanSpool?.filament?.vendor?.name || this.gateFilament.vendor || this.$t('Panels.MmuPanel.Unknown')
        )
    }

    get weightText() {
        return mmuGateWeightText(
            mmuGateWeight(
                this.mmuSpoolmanSupport === 'off' ? null : this.spoolmanSpool,
                this.mmu?.gate_remaining_weight?.[this.gateIndex],
                this.mmu?.gate_initial_weight?.[this.gateIndex]
            )
        )
    }

    get lengthText() {
        const remaining = this.spoolmanSpool?.remaining_length ?? null
        if (remaining === null) return null

        return `${Math.round(remaining / 1000)}m`
    }

    get listItemClass() {
        return {
            'disabled-panel': !this.gateStatus,
            'px-0': this.compact,
        }
    }

    get toplineClass() {
        return {
            'mb-2': !this.compact,
            'mb-1': this.compact,
            'small-overline-font': this.compact,
        }
    }

    get titleClass() {
        return {
            'text-h7': this.compact,
            'text-h6': !this.compact,
            'mb-1': true,
        }
    }

    get subtitleClass() {
        return {
            'smaller-font': this.compact,
        }
    }
}
</script>

<style scoped>
.reduced-line-height {
    line-height: 1em;
}

.smaller-font {
    font-size: 0.8em;
}

.small-overline-font {
    line-height: 0.7em;
    font-size: 0.7em !important;
}

.disabled-panel {
    opacity: 0.5;
}
</style>
