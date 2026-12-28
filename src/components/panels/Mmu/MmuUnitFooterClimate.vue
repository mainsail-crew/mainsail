<template>
    <v-tooltip :disabled="!showReport" top open-delay="500">
        <template #activator="{ on, attrs }">
            <div class="mmu-unit-footer-climate d-flex" v-bind="attrs" v-on="on">
                <span v-if="unitClimateHumidity" class="d-inline-flex align-center mr-1">
                    <v-icon v-if="showClimateIcons" size="16" class="blue--text ml-n1">{{ mdiWater }}</v-icon>
                    {{ unitClimateHumidity }}
                </span>
                <span v-if="unitClimateTemp" class="d-inline-flex align-center mr-2">
                    <v-icon v-if="showClimateIcons" size="16" class="deep-orange--text">{{ mdiThermometer }}</v-icon>
                    {{ unitClimateTemp }}
                </span>
                <span v-if="unitFans.length" class="d-inline-flex align-center mr-2">
                    <v-icon size="17" :class="fanRunning ? 'cyan--text' : 'text--disabled'">{{ mdiFan }}</v-icon>
                </span>
                <span v-if="unitHeaterIcon" class="d-inline-flex align-center ml-auto">
                    <v-icon size="17" class="red--text">{{ unitHeaterIcon }}</v-icon>
                    {{ unitHeaterTemp }}
                </span>
            </div>
        </template>
        <div>
            <div v-for="line in unitReport" :key="line">{{ line }}</div>
            <div v-for="row in perGateReport" :key="row.gate">
                {{ $t('Panels.MmuPanel.Gate') }} {{ row.gate }}: {{ row.parts.join(', ') }}
            </div>
        </div>
    </v-tooltip>
</template>
<script lang="ts">
import { Component, Mixins, Prop } from 'vue-property-decorator'
import BaseMixin from '@/components/mixins/base'
import MmuMixin from '@/components/mixins/mmu'
import type {
    MmuDryingStatus,
    MmuEnvironmentSensor,
    MmuFansStatus,
    MmuFilamentHeater,
    MmuMachineUnit,
} from '@/types/klipper/happyHare'
import { mdiWater, mdiThermometer, mdiHeatingCoil, mdiRotateOrbit, mdiFan } from '@mdi/js'
import { additionalSensors } from '@/store/variables'

// A filament heater and an environment sensor share the same numeric metrics we read for display.
type MmuClimateMetric = Partial<MmuFilamentHeater & MmuEnvironmentSensor>

interface MmuGateReportRow {
    gate: number
    parts: string[]
}

type MmuFanMode = 'off' | 'on' | 'auto'

interface MmuUnitFan {
    gate: number | null
    mode: MmuFanMode
    running: boolean
}

interface MmuUnitFanNames {
    name: string
    fan?: string
    fans?: string[]
}

const FAN_MODES: MmuFanMode[] = ['off', 'on', 'auto']

function mmuUnitFans(
    fans: MmuFansStatus[] | undefined,
    unit: MmuUnitFanNames | undefined,
    speedOf: (name: string) => number | undefined
): MmuUnitFan[] {
    const status = fans?.find((entry) => entry.unit === unit?.name)
    if (!status || !unit) return []

    const names = unit.fans ?? [unit.fan ?? '']

    return status.modes.flatMap((mode, index) => {
        if (mode === null || !FAN_MODES[mode]) return []

        return {
            gate: status.per_gate ? status.first_gate + index : null,
            mode: FAN_MODES[mode],
            running: (speedOf(names[index] ?? '') ?? 0) > 0,
        }
    })
}

/** A drying time in minutes as "4h", "1h 30m" or "45m". */
function mmuDurationText(minutes: number | null | undefined): string {
    if (typeof minutes !== 'number' || minutes <= 0) return ''

    const total = Math.round(minutes)
    const hours = Math.floor(total / 60)
    const rest = total % 60
    if (!hours) return `${rest}m`

    return rest ? `${hours}h ${rest}m` : `${hours}h`
}

@Component
export default class MmuUnitFooterClimate extends Mixins(BaseMixin, MmuMixin) {
    mdiWater = mdiWater
    mdiThermometer = mdiThermometer
    mdiFan = mdiFan

    @Prop({ type: Object, default: null }) readonly mmuMachineUnit!: MmuMachineUnit | null
    @Prop({ type: Number, required: true }) readonly unitIndex!: number

    get numGates() {
        return this.mmuMachineUnit?.num_gates ?? 0
    }

    get firstGateNumber() {
        return this.mmuMachineUnit?.first_gate ?? 0
    }

    get showClimateIcons(): boolean {
        return this.numGates > 2
    }

    get unitHeaterObj(): MmuFilamentHeater | undefined {
        const name = this.resolvePerGateName(
            this.mmuMachineUnit?.filament_heaters,
            this.mmuMachineUnit?.filament_heater
        )
        return this.heaterObj(name)
    }

    get unitClimateSensorObj(): MmuEnvironmentSensor | undefined {
        const fullname = this.resolvePerGateName(
            this.mmuMachineUnit?.environment_sensors,
            this.mmuMachineUnit?.environment_sensor
        )

        return this.environmentSensorObj(fullname)
    }

    get hasPerGateClimateSensors() {
        return !!this.mmuMachineUnit?.environment_sensors
    }

    get hasPerGateHeaters() {
        return !!this.mmuMachineUnit?.filament_heaters
    }

    get unitDryingCycle(): boolean {
        const start = this.firstGateNumber
        const end = this.firstGateNumber + this.numGates

        return this.dryingState.slice(start, end).some((state) => state === 'active' || state === 'queued')
    }

    get dryingState() {
        return this.mmu?.drying_state ?? []
    }

    get unitDrying(): MmuDryingStatus | null {
        return this.mmu?.drying?.[this.unitIndex] ?? null
    }

    get unitFans(): MmuUnitFan[] {
        const speedOf = (name: string) => (this.$store.state.printer[name] as { speed?: number } | undefined)?.speed

        return mmuUnitFans(this.mmu?.fans, this.mmuMachineUnit ?? undefined, speedOf)
    }

    get fanRunning(): boolean {
        return this.unitFans.some((fan) => fan.running)
    }

    get unitReport(): string[] {
        const lines: string[] = []
        if (!this.hasPerGateClimateSensors) {
            const humidity = this.formatMetric(this.unitClimateSensorObj, 'humidity', '%')
            const temp = this.formatMetric(this.unitClimateSensorObj, 'temperature', '°C')
            if (humidity) lines.push(`${this.$t('Panels.MmuPanel.UnitStatus.Humidity')}: ${humidity}`)
            if (temp) lines.push(`${this.$t('Panels.MmuPanel.UnitStatus.Temperature')}: ${temp}`)
        }

        const drying = this.unitDrying
        if (!drying && !this.hasPerGateHeaters && this.unitHeaterTemp) {
            const label = this.unitDryingCycle ? this.$t('Panels.MmuPanel.Drying') : this.$t('Panels.MmuPanel.Heater')
            lines.push(`${label}: ${this.unitHeaterTemp}`)
        }

        if (drying) {
            const temp = this.formatNumber(drying.temp, '°C')
            const time = mmuDurationText(drying.time)
            const humidity = this.formatNumber(drying.humidity_target, '%')
            if (temp) lines.push(`${this.$t('Panels.MmuPanel.Drying')}: ${temp}`)
            if (time) lines.push(`${this.$t('Panels.MmuPanel.UnitStatus.DryingTime')}: ${time}`)
            if (humidity) lines.push(`${this.$t('Panels.MmuPanel.UnitStatus.TargetHumidity')}: ${humidity}`)
        }

        const modes = {
            off: this.$t('Panels.MmuPanel.UnitStatus.FanOff'),
            on: this.$t('Panels.MmuPanel.UnitStatus.FanOn'),
            auto: this.$t('Panels.MmuPanel.UnitStatus.FanAuto'),
        }
        for (const fan of this.unitFans) {
            const state = fan.running
                ? this.$t('Panels.MmuPanel.UnitStatus.FanRunning')
                : this.$t('Panels.MmuPanel.UnitStatus.FanStopped')
            const values = { gate: fan.gate, mode: modes[fan.mode], state }
            const line =
                fan.gate === null
                    ? this.$t('Panels.MmuPanel.UnitStatus.Fan', values)
                    : this.$t('Panels.MmuPanel.UnitStatus.GateFan', values)
            lines.push(line.toString())
        }

        return lines
    }

    get showReport(): boolean {
        return this.showPerGateReport || this.unitReport.length > 0
    }

    get showPerGateReport(): boolean {
        return this.hasPerGateHeaters || this.hasPerGateClimateSensors
    }

    get perGateReport(): MmuGateReportRow[] {
        if (!this.showPerGateReport) return []

        const sensors = this.mmuMachineUnit?.environment_sensors
        const heaters = this.mmuMachineUnit?.filament_heaters
        const isDrying = this.unitDryingCycle

        const rows: MmuGateReportRow[] = []
        for (let i = 0; i < this.numGates; i++) {
            const gate = this.firstGateNumber + i
            const parts: string[] = []

            const sensorObj = this.environmentSensorObj(this.stripQuotes(sensors?.[i]))
            if (sensorObj) {
                const h = this.formatMetric(sensorObj, 'humidity', '%')
                const t = this.formatMetric(sensorObj, 'temperature', '°C')
                if (h || t) parts.push([h, t].filter(Boolean).join('/'))
            }

            const heaterObj = this.heaterObj(this.stripQuotes(heaters?.[i]))
            if (heaterObj) {
                parts.push(this.heaterPartText(heaterObj, isDrying ? this.dryingState?.[gate] : undefined))
            }

            rows.push({ gate, parts })
        }

        return rows
    }

    get unitHeaterIcon() {
        if (this.unitDryingCycle) return mdiRotateOrbit

        if (this.hasPerGateHeaters) {
            // Check all heaters on unit
            const heaters = this.mmuMachineUnit?.filament_heaters
            for (let i = 0; i < this.numGates; i++) {
                const target = this.heaterObj(this.stripQuotes(heaters?.[i]))?.target
                if (typeof target === 'number' && target > 0) return mdiHeatingCoil
            }
        } else if (this.unitHeaterTemp) return mdiHeatingCoil

        return undefined
    }

    get unitClimateHumidity() {
        if (this.hasPerGateClimateSensors && !this.unitClimateSensorObj) return '...'
        if (!this.unitClimateSensorObj) return undefined

        return this.formatMetric(this.unitClimateSensorObj, 'humidity', '%')
    }

    get unitClimateTemp() {
        if (this.hasPerGateClimateSensors && !this.unitClimateSensorObj) return '...'
        if (!this.unitClimateSensorObj) return undefined
        const value = this.formatMetric(this.unitClimateSensorObj, 'temperature', '°C')

        return value ? (this.hasPerGateClimateSensors ? `${value} ...` : value) : undefined
    }

    get unitHeaterTemp() {
        const dryingTemp = this.unitDrying?.temp
        if (typeof dryingTemp === 'number' && dryingTemp > 0) {
            return `${this.formatNumber(dryingTemp, '°C')}${this.hasPerGateHeaters ? ' ...' : ''}`
        }

        if (!this.unitHeaterObj && this.mmuGate >= 0) return undefined
        if (!this.unitHeaterObj && this.hasPerGateHeaters) return '...'
        const raw = this.unitHeaterObj?.target
        if (typeof raw !== 'number' || raw <= 0) return undefined
        const value = this.formatMetric(this.unitHeaterObj, 'target', '°C')
        return value ? (this.hasPerGateHeaters ? `${value} ...` : value) : undefined
    }

    environmentSensorObj(fullname: string | undefined): MmuEnvironmentSensor | undefined {
        if (!fullname) return undefined

        const sensorType = this.$store.state.printer.configfile?.settings?.[fullname.toLowerCase()]?.sensor_type
        const lowerSensorType = typeof sensorType === 'string' ? sensorType.toLowerCase() : ''

        // return sensor object itself, to display just temp for normal sensors
        if (!additionalSensors.includes(lowerSensorType)) {
            return this.$store.state.printer[fullname] as MmuEnvironmentSensor | undefined
        }

        const parts = fullname.split(' ')
        if (parts.length !== 2) return undefined
        const name = parts[1]
        const printer = this.$store.state.printer
        const printerObj = printer[`${lowerSensorType} ${name}`] as MmuEnvironmentSensor | undefined
        if (!printerObj && lowerSensorType.startsWith('aht')) {
            return printer[`aht10 ${name}`] as MmuEnvironmentSensor | undefined
        }

        return printerObj
    }

    heaterPartText(heaterObj: MmuFilamentHeater, state: string | undefined): string {
        const target = this.formatMetric(heaterObj, 'target', '°C') ?? '--'
        switch (state) {
            case 'active':
                return `${this.$t('Panels.MmuPanel.Drying')}: ${target}`
            case 'queued':
                return this.$t('Panels.MmuPanel.DryingQueued').toString()
            case 'complete':
                return this.$t('Panels.MmuPanel.DryingComplete').toString()
            case 'canceled':
            case 'cancelled':
                return this.$t('Panels.MmuPanel.DryingCancelled').toString()
            default:
                return `${this.$t('Panels.MmuPanel.Heater')}: ${target}`
        }
    }

    heaterObj(name: string | undefined): MmuFilamentHeater | undefined {
        if (!name) return undefined
        return this.$store.state.printer[name] as MmuFilamentHeater | undefined
    }

    formatMetric(
        obj: MmuClimateMetric | undefined,
        key: 'humidity' | 'temperature' | 'target',
        suffix: string
    ): string | undefined {
        return this.formatNumber(obj?.[key], suffix)
    }

    formatNumber(value: number | null | undefined, suffix: string): string | undefined {
        return typeof value === 'number' ? `${value.toFixed(0)}${suffix}` : undefined
    }

    resolvePerGateName(perGate: string[] | undefined, single: string | undefined) {
        if (!perGate) return this.stripQuotes(single)

        const start = this.firstGateNumber
        const end = start + this.numGates
        if (this.mmuGate < start || this.mmuGate >= end) return undefined
        return this.stripQuotes(perGate[this.mmuGate - start])
    }

    stripQuotes(v?: string) {
        return v?.replace(/^"(.*)"$/, '$1')
    }
}
</script>

<style scoped>
/* keep an empty climate row's height when another unit shows one */
.mmu-units:has(.mmu-unit-footer-climate > *) .mmu-unit-footer-climate {
    min-height: 1.25rem;
}
</style>
