<template>
    <g v-if="hasSensor">
        <circle v-if="homingTo" cx="258" :cy="yPosition" r="12" class="sensor-homing" />
        <circle cx="258" :cy="yPosition" r="8" stroke-width="1" :class="circleClass" />
        <text x="278" :y="yPosition + 5" :class="textClass">{{ sensorText }}</text>
        <transition name="homed">
            <text v-if="homedTo" x="219.5" :y="yPosition + 5" font-weight="bold">H</text>
        </transition>
    </g>
</template>

<script lang="ts">
import { Component, Mixins, Prop } from 'vue-property-decorator'
import BaseMixin from '@/components/mixins/base'
import MmuMixin, {
    FILAMENT_POS_HOMED_ENTRY,
    FILAMENT_POS_HOMED_GATE,
    FILAMENT_POS_HOMED_TS,
    SENSOR_EXIT,
    SENSOR_SHARED_EXIT,
} from '@/components/mixins/mmu'
import type { MmuSensorName } from '@/components/mixins/mmu'
import { mmuHomingSensors, mmuTipSensor } from '@/plugins/mmuFilamentTip'

@Component
export default class MmuFilamentStatusSensor extends Mixins(BaseMixin, MmuMixin) {
    @Prop({ type: String, required: true }) readonly sensorName!: MmuSensorName
    @Prop({ type: String, required: true }) readonly sensorText!: string
    @Prop({ type: Number, required: true }) readonly yPosition!: number
    @Prop({ type: Boolean, default: false }) readonly outsideZone!: boolean
    @Prop({ type: Boolean, default: false }) readonly tipPassed!: boolean

    get hasSensor() {
        return this.hasMmuSensor(this.sensorName)
    }

    get sensorStatus() {
        return this.getMmuSensor(this.sensorName)
    }

    get circleClass() {
        return {
            'sensor-disabled': this.sensorStatus === null,
            'sensor-triggered': this.sensorStatus === true,
            'sensor-open': this.sensorStatus === false,
            'outside-zone': this.outsideZone,
        }
    }

    get textClass() {
        return {
            'text-disabled': this.sensorStatus === null,
        }
    }

    get homingTo() {
        const sensor = mmuTipSensor(this.sensorName)

        return sensor !== undefined && mmuHomingSensors(this.mmu?.homing).includes(sensor)
    }

    get homedTo() {
        if (this.sensorName === 'extruder') return this.mmuFilamentPos === FILAMENT_POS_HOMED_ENTRY
        // the state outlasts the homing move, so the mark ends when the tip moves on
        if (this.sensorName === 'toolhead') return this.mmuFilamentPos === FILAMENT_POS_HOMED_TS && !this.tipPassed

        if (this.sensorName !== SENSOR_EXIT && this.sensorName !== SENSOR_SHARED_EXIT) return false

        return this.configGateHomingEndstop === this.sensorName && this.mmuFilamentPos === FILAMENT_POS_HOMED_GATE
    }
}
</script>

<style scoped>
text {
    fill: currentColor;
}

.text-disabled {
    opacity: 0.5;
}

.sensor-triggered {
    fill: limegreen;
}

.sensor-homing {
    fill: none;
    stroke-width: 2;
    animation: sensor-homing 1s ease-in-out infinite;
}

@keyframes sensor-homing {
    0%,
    100% {
        opacity: 0.2;
    }
    50% {
        opacity: 1;
    }
}

.sensor-disabled {
    stroke: var(--disabled-stroke);
    stroke-dasharray: 2, 1;
    fill: var(--zone-background-dark-theme);
}

html.theme--light .sensor-disabled {
    fill: var(--zone-background-light-theme);
}

.sensor-open {
    fill: var(--zone-background-dark-theme);
}

html.theme--light .sensor-open {
    fill: var(--zone-background-light-theme);
}

.sensor-disabled.outside-zone {
    fill: var(--background-dark-theme);
}

html.theme--light .sensor-disabled.outside-zone {
    fill: var(--background-light-theme);
}

.sensor-open.outside-zone {
    fill: var(--background-dark-theme);
}

html.theme--light .sensor-open.outside-zone {
    fill: var(--background-light-theme);
}

.homed-leave-active {
    transition: opacity 0.6s ease-in;
}

.homed-leave-to {
    opacity: 0;
}
</style>
