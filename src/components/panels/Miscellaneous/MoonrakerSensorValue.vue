<template>
    <div class="d-flex w-100 flex-row align-center">
        <v-icon small left>{{ unitToSymbol(unit) }}</v-icon>
        <span class="flex-grow-1">{{ name }}:</span>
        <span>{{ output }}</span>
    </div>
</template>

<script lang="ts">
import { convertName, unitToSymbol } from '@/plugins/helpers'
import { Component, Mixins, Prop } from 'vue-property-decorator'
import BaseMixin from '@/components/mixins/base'
import type { ServerSensor } from '@/store/server/sensor/types'
import type { SensorValues } from '@/types/moonraker/DevicesRPC'

interface SensorParameterConfig {
    units?: string
}

type SensorConfig = Record<`parameter_${string}`, SensorParameterConfig>

@Component
export default class MoonrakerSensorValue extends Mixins(BaseMixin) {
    convertName = convertName
    unitToSymbol = unitToSymbol

    @Prop({ type: String, required: true }) declare readonly sensor: string
    @Prop({ type: String, required: true }) declare readonly valueName: string

    get sensorData(): SensorValues {
        const sensor: ServerSensor | null = this.$store.getters['server/sensor/getSensor'](this.sensor)

        return sensor?.values ?? {}
    }

    get sensorConfig(): SensorConfig {
        return this.$store.getters['server/getConfigSection']<SensorConfig>(`sensor ${this.sensor}`) ?? {}
    }

    get parameterConfig(): SensorParameterConfig {
        return this.sensorConfig[`parameter_${this.valueName}`] ?? {}
    }

    get unit(): string {
        return this.parameterConfig.units ?? ''
    }

    get value() {
        if (!(this.valueName in this.sensorData)) return '--'

        return Math.round(this.sensorData[this.valueName] * 1000) / 1000
    }

    get output() {
        if (this.unit === '') return this.value

        return `${this.value} ${this.unit}`
    }

    get name() {
        return this.convertName(this.valueName)
    }
}
</script>
