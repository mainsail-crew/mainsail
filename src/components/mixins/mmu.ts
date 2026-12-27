import Component from 'vue-class-component'
import { W3C_COLORS } from '@/plugins/w3c'
import { Mixins } from 'vue-property-decorator'
import BaseMixin from '@/components/mixins/base'
import type {
    MmuAction,
    MmuActiveFilament,
    MmuDirection,
    MmuEncoderDetectionMode,
    MmuMachineStatus,
    MmuMachineUnit,
    MmuStatus,
} from '@/types/klipper/happyHare'
import type { SpoolmanSpool } from '@/types/spoolman'
import { mmuBufferName, mmuHasBuffer } from '@/plugins/mmuSyncFeedback'

export type MmuSensorName = keyof MmuStatus['sensors']
type MmuUnitGateMenuDisabled = boolean | ((gate: number) => boolean)
type MmuUnitGateMenuAction = { kind: 'gcode'; command: string } | { kind: 'call'; fn: (gate: number) => void }

export interface MmuGateFilament {
    name: string | null
    material: string | null
    vendor: string | null
    color: string | null
    spoolId: number
    temperature: number
}

export interface MmuUnitGateContextMenuItem {
    icon: string
    label: string
    loading: string
    disabled?: MmuUnitGateMenuDisabled
    action: MmuUnitGateMenuAction
}

export const NO_FILAMENT_COLOR = '#808182E3'

export const TOOL_GATE_BYPASS = -2
export const TOOL_GATE_UNKNOWN = -1

export const GATE_UNKNOWN = -1
export const GATE_EMPTY = 0
export const GATE_AVAILABLE = 1 // Available to load from either buffer or spool
export const GATE_AVAILABLE_FROM_BUFFER = 2

export const UNIT_UNKNOWN = -1

export const FILAMENT_SPEED_OVERRIDE_MIN = 10
export const FILAMENT_SPEED_OVERRIDE_MAX = 150

export const MmuTtgMap_START_X = 10
export const MmuTtgMap_START_Y = 8
export const MmuTtgMap_VERTICAL_SPACING = 12
export const MmuTtgMap_GROUP_SPACING = 12
export const MmuTtgMap_MAP_SPACE = 80
export const MmuTtgMap_LEADER = 10

export const FILAMENT_POS_UNKNOWN = -1
export const FILAMENT_POS_UNLOADED = 0 // Parked in gate
export const FILAMENT_POS_HOMED_GATE = 1 // Homed at either gate or gear sensor (currently assumed mutually exclusive sensors)
export const FILAMENT_POS_START_BOWDEN = 2 // Point of fast load portion
export const FILAMENT_POS_IN_BOWDEN = 3 // Some unknown position in the bowden
export const FILAMENT_POS_END_BOWDEN = 4 // End of fast load portion
export const FILAMENT_POS_HOMED_ENTRY = 5 // Homed at entry sensor
export const FILAMENT_POS_HOMED_EXTRUDER = 6 // Collision homing case at extruder gear entry
export const FILAMENT_POS_EXTRUDER_ENTRY = 7 // Past extruder gear entry
export const FILAMENT_POS_HOMED_TS = 8 // Homed at toolhead sensor
export const FILAMENT_POS_IN_EXTRUDER = 9 // In extruder past toolhead sensor
export const FILAMENT_POS_LOADED = 10 // Homed to nozzle

export const SENSOR_ENTRY = 'mmu_entry' satisfies MmuSensorName
export const SENSOR_EXIT = 'mmu_exit' satisfies MmuSensorName
export const SENSOR_SHARED_EXIT = 'mmu_shared_exit' satisfies MmuSensorName

const V3_SENSOR_NAMES: Partial<Record<MmuSensorName, MmuSensorName>> = {
    [SENSOR_ENTRY]: 'mmu_pre_gate',
    [SENSOR_EXIT]: 'mmu_gear',
    [SENSOR_SHARED_EXIT]: 'mmu_gate',
}

export function mmuSensorKey(
    sensors: MmuStatus['sensors'] | undefined,
    name: MmuSensorName
): MmuSensorName | undefined {
    if (!sensors) return undefined
    if (name in sensors) return name

    const v3Name = V3_SENSOR_NAMES[name]

    return v3Name !== undefined && v3Name in sensors ? v3Name : undefined
}

export function mmuEndstopName(endstop: string): string {
    const v4Name = Object.entries(V3_SENSOR_NAMES).find(([, v3Name]) => v3Name === endstop)?.[0]

    return v4Name ?? endstop
}

export function mmuEffectiveConfig(
    settings: Record<string, Record<string, unknown> | undefined>,
    changes: Record<string, Record<string, unknown>>,
    unitName: string
): Record<string, unknown> {
    const toolhead = settings[`mmu_unit ${unitName}`.toLowerCase()]?.toolhead
    const sections = ['mmu', 'mmu_parameters', `mmu_unit_parameters ${unitName}`.toLowerCase()]
    if (typeof toolhead === 'string') sections.push(`mmu_toolhead ${toolhead}`.toLowerCase())

    return Object.assign({}, ...sections.map((section) => ({ ...settings[section], ...changes[section] })))
}

export const DIRECTION_LOAD = 1 satisfies MmuDirection
export const DIRECTION_UNKNOWN = 0 satisfies MmuDirection
export const DIRECTION_UNLOAD = -1 satisfies MmuDirection

export const ENCODER_DETECTION_OFF = 0 satisfies MmuEncoderDetectionMode
export const ENCODER_DETECTION_AUTO = 2 satisfies MmuEncoderDetectionMode

export const ACTION_IDLE = 'Idle' satisfies MmuAction
export const ACTION_LOADING = 'Loading' satisfies MmuAction
export const ACTION_LOADING_EXTRUDER = 'Loading Ext' satisfies MmuAction
export const ACTION_UNLOADING = 'Unloading' satisfies MmuAction
export const ACTION_UNLOADING_EXTRUDER = 'Exiting Ext' satisfies MmuAction
export const ACTION_FORMING_TIP = 'Forming Tip' satisfies MmuAction
export const ACTION_CUTTING_TIP = 'Cutting Tip' satisfies MmuAction
export const ACTION_HEATING = 'Heating' satisfies MmuAction
export const ACTION_CHECKING = 'Checking' satisfies MmuAction
export const ACTION_HOMING = 'Homing' satisfies MmuAction
export const ACTION_SELECTING = 'Selecting' satisfies MmuAction
export const ACTION_CUTTING_FILAMENT = 'Cutting Filament' satisfies MmuAction
export const ACTION_PURGING = 'Purging' satisfies MmuAction

@Component({})
export default class MmuMixin extends Mixins(BaseMixin) {
    get mmu(): MmuStatus | undefined {
        return this.$store.state.printer.mmu ?? undefined
    }

    get hasMmuEncoder() {
        return this.mmu?.encoder != null
    }

    get hasFilamentProportionalSensor() {
        return this.hasMmuSensor('filament_proportional')
    }

    get hasFilamentCompressionSensor() {
        return this.hasMmuSensor('filament_compression')
    }

    get hasFilamentTensionSensor() {
        return this.hasMmuSensor('filament_tension')
    }

    get hasSyncFeedback(): boolean {
        const hasSensors =
            this.hasFilamentCompressionSensor || this.hasFilamentTensionSensor || this.hasFilamentProportionalSensor

        return mmuHasBuffer(this.mmu?.sync_feedback_state, this.mmuUnitConfig, hasSensors)
    }

    get mmuUnitConfig(): Record<string, unknown> | undefined {
        const unitName = this.getMmuMachineUnit(Math.max(this.mmuUnit, 0))?.name ?? ''

        return this.$store.state.printer.configfile?.settings?.[`mmu_unit ${unitName}`.toLowerCase()]
    }

    get mmuBowdenLength(): number | undefined {
        const unit = this.getMmuMachineUnit(Math.max(this.mmuUnit, 0))
        const variables = this.$store.state.printer.save_variables?.variables ?? {}
        const lengths =
            variables[`mmu_${unit?.name}_bowden_lengths`.toLowerCase()] ?? variables.mmu_calibration_bowden_lengths
        if (!Array.isArray(lengths)) return undefined

        const gate = unit?.variable_bowden_lengths === false ? 0 : this.mmuGate - (unit?.first_gate ?? 0)
        const length = lengths[gate] ?? lengths[0]

        return typeof length === 'number' && length > 0 ? length : undefined
    }

    get mmuBufferName(): string | undefined {
        return mmuBufferName(this.mmuUnitConfig)
    }

    get mmuMachine(): MmuMachineStatus | undefined {
        return this.$store.state.printer.mmu_machine ?? undefined
    }

    get mmuSettings(): Record<string, unknown> {
        const unitName = this.getMmuMachineUnit(Math.max(this.mmuUnit, 0))?.name ?? ''

        return mmuEffectiveConfig(
            this.$store.state.printer.configfile?.settings ?? {},
            this.mmu?.config_changes ?? {},
            unitName
        )
    }

    get mmuSoftwareVars(): Record<string, unknown> {
        return this.$store.state.printer['gcode_macro _MMU_SOFTWARE_VARS'] ?? {}
    }

    get mmuNumGates() {
        return this.mmu?.num_gates ?? 0
    }

    get spoolWidth() {
        if (this.mmuNumGates <= 8) return 56
        if (this.mmuNumGates <= 16) return 48

        return 40
    }

    get ttgMap() {
        return this.mmu?.ttg_map ?? []
    }

    get endlessSpoolGroups() {
        return this.mmu?.endless_spool_groups ?? []
    }

    get mmuAction() {
        return this.mmu?.action ?? ACTION_IDLE
    }

    get mmuPrintState() {
        return this.mmu?.print_state ?? ''
    }

    get isMmuPaused() {
        return ['pause_locked', 'paused'].includes(this.mmuPrintState)
    }

    get mmuSensors() {
        return this.mmu?.sensors ?? undefined
    }

    get mmuEncoder() {
        return this.mmu?.encoder ?? undefined
    }

    get mmuNumUnits() {
        return this.mmuMachine?.num_units ?? 1
    }

    get mmuUnit() {
        return this.mmu?.unit ?? UNIT_UNKNOWN
    }

    get mmuGate() {
        return this.mmu?.gate ?? TOOL_GATE_UNKNOWN
    }

    get mmuTool() {
        return this.mmu?.tool ?? TOOL_GATE_UNKNOWN
    }

    get mmuHasBypass() {
        if (!this.getMmuMachineUnit(0)) return this.mmu?.has_bypass ?? false

        for (let i = 0; i < this.mmuNumUnits; i++) {
            if (this.getMmuMachineUnit(i)?.has_bypass) return true
        }

        return false
    }

    get mmuFilamentPos() {
        return this.mmu?.filament_pos ?? FILAMENT_POS_UNKNOWN
    }

    get mmuBypassFilament(): MmuActiveFilament | null {
        if (this.mmuGate !== TOOL_GATE_BYPASS) return null

        return this.mmu?.active_filament ?? null
    }

    get mmuSyncDrive() {
        return this.mmu?.sync_drive ?? false
    }

    get mmuSpoolmanSupport() {
        return this.mmu?.spoolman_support ?? 'off'
    }

    get mmuServo() {
        return this.mmu?.selector?.servo ?? this.mmu?.servo ?? 'Unknown'
    }

    get mmuGrip() {
        return this.mmu?.selector?.grip ?? this.mmu?.grip ?? 'Unknown'
    }

    get mmuEspoolers() {
        return this.mmu?.espooler
    }

    get configGateHomingEndstop(): string {
        const endstop = this.mmuSettings.gate_homing_endstop

        return typeof endstop === 'string' ? mmuEndstopName(endstop) : ''
    }

    get canSend(): boolean {
        const idleTimeout = this.$store.state.printer.idle_timeout?.state ?? ''

        return this.klipperReadyForGui && this.printer_state !== 'printing' && idleTimeout !== 'Printing'
    }

    /*
     * Helper functions
     */

    getMmuMachineUnit(unitIndex: number): MmuMachineUnit | undefined {
        return (this.mmuMachine?.[`unit_${unitIndex}`] as MmuMachineUnit) ?? undefined
    }

    getMmuGateStatus(gateIndex: number): number {
        if (gateIndex === TOOL_GATE_BYPASS) {
            // the bypass has no gate status, so we use the filament position
            if (this.mmuGate === TOOL_GATE_BYPASS && this.mmuFilamentPos === FILAMENT_POS_LOADED) return GATE_AVAILABLE

            return GATE_EMPTY
        }

        return this.mmu?.gate_status?.[gateIndex] ?? GATE_EMPTY
    }

    getMmuGateFilament(gateIndex: number): MmuGateFilament {
        if (gateIndex === TOOL_GATE_BYPASS) {
            const filament = this.mmuBypassFilament
            const spoolId = filament?.spool_id ?? -1

            return {
                name: filament?.filament_name || null,
                material: filament?.material || null,
                vendor: filament?.vendor || null,
                color: filament?.color || null,
                spoolId: spoolId > 0 ? spoolId : -1,
                temperature: filament?.temperature || -1,
            }
        }

        const spoolId = this.mmu?.gate_spool_id?.[gateIndex] ?? -1

        return {
            name: this.mmu?.gate_filament_name?.[gateIndex] || null,
            material: this.mmu?.gate_material?.[gateIndex] || null,
            vendor: null,
            color: this.mmu?.gate_color?.[gateIndex] || null,
            spoolId: spoolId > 0 ? spoolId : -1,
            temperature: this.mmu?.gate_temperature?.[gateIndex] || -1,
        }
    }

    /**
     * Color of the gate (or bypass): Happy Hare color first, then the color of the assigned Spoolman spool.
     */
    getMmuGateColor(gateIndex: number): string | null {
        const filament = this.getMmuGateFilament(gateIndex)
        if (filament.color) return filament.color
        if (filament.spoolId < 0) return null

        const spool: SpoolmanSpool | null = this.$store.getters['server/spoolman/getSpool'](filament.spoolId)

        return spool?.filament?.color_hex || null
    }

    /**
     * True, if Happy Hare publishes identifying metadata for the bypass. A measurement only (e.g. `td`)
     * doesn't identify the filament.
     */
    get hasMmuBypassFilamentIdentity(): boolean {
        const filament = this.getMmuGateFilament(TOOL_GATE_BYPASS)

        return !!(filament.name || filament.material || filament.vendor || filament.color || filament.spoolId > 0)
    }

    hasMmuSensor(sensorName: MmuSensorName) {
        return mmuSensorKey(this.mmuSensors, sensorName) !== undefined
    }

    getMmuSensor(sensorName: MmuSensorName) {
        const key = mmuSensorKey(this.mmuSensors, sensorName)

        return key === undefined ? undefined : this.mmuSensors?.[key]
    }

    doSend(gcode: string) {
        return this.$store.dispatch('printer/sendGcode', gcode)
    }

    /**
     * MMU actions like MMU_EJECT can be started from the MMU controls and from the gate menus,
     * so their loading state is stored globally instead of in the component, which sends the G-Code.
     */
    async doSendWithSharedLoading(gcode: string, loading: string) {
        await this.$store.dispatch('socket/addLoading', loading)
        await this.doSend(gcode)
        await this.$store.dispatch('socket/removeLoading', loading)
    }

    formColorString(color: string | null) {
        if (!color) return NO_FILAMENT_COLOR

        const namedColor = W3C_COLORS.find((c) => c.name === color.toLowerCase())
        if (namedColor) {
            return namedColor.hex.length === 7 ? `${namedColor.hex}FF` : namedColor.hex.toUpperCase()
        }

        const hexPattern = /^#?([0-9A-Fa-f]{6}([0-9A-Fa-f]{2})?)$/
        const match = color.match(hexPattern)
        if (!match) return NO_FILAMENT_COLOR

        const hex = match[1]
        const normalized = `#${hex}${hex.length === 6 ? 'FF' : ''}`

        return normalized.toUpperCase()
    }
}
