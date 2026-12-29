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

export interface MmuBufferStatus {
    modelled?: number | null
    tension?: boolean | null
    compression?: boolean | null
    range?: number
    maxRange?: number
    springState?: string
}

export function mmuHasBuffer(
    state: string | null | undefined,
    unitConfig: Record<string, unknown> | undefined,
    hasSensors: boolean
) {
    if (state === null || state === 'unavailable') return false
    if (unitConfig) return mmuBufferName(unitConfig) !== undefined

    return hasSensors
}

export function mmuBufferName(unitConfig: Record<string, unknown> | undefined) {
    const buffer = unitConfig?.buffer

    return typeof buffer === 'string' && buffer !== '' ? buffer : undefined
}

export function mmuBufferArrows(tension: boolean | null | undefined, compression: boolean | null | undefined) {
    if (tension && compression) return 'neutral'
    if (tension) return 'tension'
    if (compression) return 'compression'

    return ''
}

export function mmuBufferLabel(
    state: string | null | undefined,
    tension: boolean | null | undefined,
    compression: boolean | null | undefined
) {
    if (state === 'tension') return 'tension'
    if (state === 'compressed') return 'compression'
    if (state === 'neutral') return tension && compression ? 'neutral' : ''
    if (state === 'inactive' || state === 'disabled') return state

    return ''
}

export function mmuBufferPiston(buffer: MmuBufferStatus) {
    const maximum = Math.max(0, buffer.maxRange ?? buffer.range ?? 1) || 1
    const range = Math.min(maximum, Math.max(0, buffer.range ?? maximum))
    const center = maximum / 2

    let position = Math.max(0, Math.min(maximum, center + ((buffer.modelled ?? 0) * range) / 2))
    // a switch sits at the end of the range, a buffer sprung that way rests at the end of its travel
    const tensionEnd = buffer.springState === 'tension' ? 0 : center - range / 2
    const compressionEnd = buffer.springState === 'compression' ? maximum : center + range / 2
    if (buffer.tension && !buffer.compression) position = Math.min(position, tensionEnd)
    if (buffer.compression && !buffer.tension) position = Math.max(position, compressionEnd)

    return position / maximum
}

export type MmuTipSensor = 'entry' | 'exit' | 'sharedExit' | 'encoder' | 'extruder' | 'toolhead'

export interface MmuTipPlaces extends Record<MmuTipSensor, number> {
    unknown: number
    afterGate: number
    endBowden: number
    extruderEntrance: number
    beforeToolhead: number
    cutPoint: number
    gateBlade: number
    coolingTube: number
    nozzle: number
    clearance: number
}

export interface MmuTipStatus {
    filamentPos: number
    bypass: boolean
    gateEmpty: boolean
    bowdenProgress: number
    extruderProgress?: number
    encoderTravel?: number
    direction?: number
    idle?: boolean
    parkedPastEndstop?: boolean
    noBowden: boolean
    cutFragment?: boolean
    gateCut?: boolean
    gateHomingEndstop?: MmuTipSensor
    sensors: Partial<Record<MmuTipSensor, boolean | null>>
}

// the encoder reports movement, not presence, so it never bounds the tip
const PRESENCE_SENSORS: MmuTipSensor[] = ['entry', 'exit', 'sharedExit', 'extruder', 'toolhead']
const GATE_SENSORS: MmuTipSensor[] = ['entry', 'exit', 'sharedExit']

const SENSOR_NAMES: Record<string, MmuTipSensor> = {
    mmu_entry: 'entry',
    mmu_exit: 'exit',
    mmu_shared_exit: 'sharedExit',
    encoder: 'encoder',
    extruder: 'extruder',
    toolhead: 'toolhead',
}

const STATE_PLACES: Record<number, keyof MmuTipPlaces> = {
    [FILAMENT_POS_HOMED_ENTRY]: 'extruder',
    [FILAMENT_POS_HOMED_EXTRUDER]: 'extruderEntrance',
    [FILAMENT_POS_EXTRUDER_ENTRY]: 'beforeToolhead',
    [FILAMENT_POS_HOMED_TS]: 'toolhead',
    [FILAMENT_POS_IN_EXTRUDER]: 'coolingTube',
    [FILAMENT_POS_LOADED]: 'nozzle',
}

export function mmuTipSensor(name: string): MmuTipSensor | undefined {
    return SENSOR_NAMES[name.replace(/^.*:/, '').replace(/_\d+$/, '')]
}

export function mmuHomingSensors(homing: { endstops?: string[] } | null | undefined): MmuTipSensor[] {
    const sensors = (homing?.endstops ?? []).map((name) => mmuTipSensor(name))

    return sensors.filter((sensor): sensor is MmuTipSensor => sensor !== undefined)
}

function gateHomingEndstop(status: MmuTipStatus) {
    const endstop = status.noBowden && status.gateHomingEndstop === 'sharedExit' ? 'extruder' : status.gateHomingEndstop
    if (endstop === undefined || endstop === 'encoder') return endstop

    return status.sensors[endstop] === undefined ? undefined : endstop
}

function parkedTip(status: MmuTipStatus, places: MmuTipPlaces, endstop?: MmuTipSensor) {
    if (!endstop) return places.afterGate - places.clearance

    return places[endstop] + (status.parkedPastEndstop ? places.clearance : -places.clearance)
}

// the bowden is measured from where the gate homing leaves the filament
function bowdenStart(status: MmuTipStatus, places: MmuTipPlaces) {
    const endstop = gateHomingEndstop(status)
    if (!endstop) return places.afterGate

    return places[endstop] + (status.parkedPastEndstop ? places.clearance : 0)
}

function bowdenTip(status: MmuTipStatus, places: MmuTipPlaces) {
    const start = bowdenStart(status, places)

    if (status.bowdenProgress >= 0) {
        const progress = Math.min(status.bowdenProgress, 100) / 100

        return start + (places.endBowden - start) * progress
    }

    if (status.filamentPos === FILAMENT_POS_START_BOWDEN) return start
    if (status.filamentPos === FILAMENT_POS_END_BOWDEN) return places.endBowden

    // the progress is withdrawn once the bowden move ends, so the tip is where that move was heading
    if (!status.idle && status.direction === DIRECTION_LOAD) return places.endBowden
    if (!status.idle && status.direction === DIRECTION_UNLOAD) return start

    return (start + places.endBowden) / 2
}

// the tip follows an encoder that homes the gate until the bowden move is reported
function encoderTip(status: MmuTipStatus, places: MmuTipPlaces) {
    const travel = status.encoderTravel
    if (travel === undefined || status.direction !== DIRECTION_LOAD) return undefined
    if (status.filamentPos > FILAMENT_POS_HOMED_GATE) return undefined

    const start = bowdenStart(status, places)

    return start + (places.endBowden - start) * Math.min(travel, 1)
}

// 0 is the extruder gears and 100 the nozzle, negative when not reported
function extruderTip(status: MmuTipStatus, places: MmuTipPlaces) {
    const progress = status.extruderProgress ?? -1
    // without a homing sensor the state stays at the end of the bowden while the extruder loads
    if (progress < 0 || status.filamentPos < FILAMENT_POS_END_BOWDEN) return undefined
    if (progress === 0 && status.direction === DIRECTION_UNLOAD && status.sensors.extruder !== undefined) {
        return places.extruder
    }

    return places.extruderEntrance + ((places.nozzle - places.extruderEntrance) * Math.min(progress, 100)) / 100
}

function boundsTip(status: MmuTipStatus, sensor: MmuTipSensor) {
    if (status.bypass) return !GATE_SENSORS.includes(sensor)

    return !(status.noBowden && sensor === 'sharedExit')
}

// a sensor past the cut sees the fragment, not the filament
function seesFragment(status: MmuTipStatus, places: MmuTipPlaces, sensor: MmuTipSensor) {
    return !!status.cutFragment && places[sensor] > places.cutPoint
}

function clearBoundsTip(status: MmuTipStatus, sensor: MmuTipSensor) {
    if (sensor === 'entry') return status.filamentPos <= FILAMENT_POS_UNLOADED
    if (GATE_SENSORS.includes(sensor)) return status.filamentPos <= FILAMENT_POS_HOMED_GATE

    return true
}

function stateTip(status: MmuTipStatus, places: MmuTipPlaces) {
    const pos = status.filamentPos
    const endstop = gateHomingEndstop(status)
    // a cut leaves the filament end at the blade, on top of the fragment
    const statePlace = status.cutFragment && pos === FILAMENT_POS_IN_EXTRUDER ? 'cutPoint' : STATE_PLACES[pos]
    const progressTip = extruderTip(status, places)

    if (status.bypass) {
        if (pos < FILAMENT_POS_HOMED_ENTRY) return 0
        if (progressTip !== undefined) return progressTip

        return statePlace ? places[statePlace] : places.unknown
    }

    if (pos < FILAMENT_POS_UNLOADED) return places.unknown

    const travelTip = encoderTip(status, places)
    if (travelTip !== undefined) return travelTip

    if (pos === FILAMENT_POS_UNLOADED) {
        if (status.gateEmpty) return 0

        return parkedTip(status, places, endstop)
    }

    if (pos === FILAMENT_POS_HOMED_GATE) return endstop ? places[endstop] : places.afterGate

    if (progressTip !== undefined) return progressTip
    if ([FILAMENT_POS_START_BOWDEN, FILAMENT_POS_IN_BOWDEN, FILAMENT_POS_END_BOWDEN].includes(pos))
        return bowdenTip(status, places)

    return statePlace ? places[statePlace] : places.unknown
}

// a held tip stands in for the reported position, the sensors still bound it
export function mmuFilamentTip(status: MmuTipStatus, places: MmuTipPlaces, heldTip?: number) {
    if (status.gateCut) return places.gateBlade

    const sensors = PRESENCE_SENSORS.filter(
        (sensor) => boundsTip(status, sensor) && !seesFragment(status, places, sensor)
    )

    let lower = 0
    for (const sensor of sensors) {
        if (status.sensors[sensor] === true) lower = Math.max(lower, places[sensor])
    }

    // an unload leaves the tip at the sensor it has just cleared
    const clearance = status.direction === DIRECTION_UNLOAD ? 0 : places.clearance
    let upper = status.cutFragment ? places.cutPoint : Infinity
    for (const sensor of sensors) {
        const clear = status.sensors[sensor] === false && clearBoundsTip(status, sensor)
        if (clear && places[sensor] > lower) upper = Math.min(upper, places[sensor] - clearance)
    }

    // a reported extruder progress is followed through a homing move
    const held = extruderTip(status, places) === undefined ? heldTip : undefined

    return Math.max(lower, Math.min(held ?? stateTip(status, places), upper))
}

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
