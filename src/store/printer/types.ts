import type { PrinterTempHistoryState } from '@/store/printer/tempHistory/types'
import type { PrinterEndstopsStatus, PrinterInfo } from '@/types/moonraker/PrinterRPC'
import type { GcodeMetadata } from '@/types/moonraker/FileManagerRPC'

export interface VTextareaType extends HTMLInputElement {
    $refs: {
        input: HTMLTextAreaElement
    }
}

export interface PrinterState extends Partial<Pick<PrinterInfo, 'hostname' | 'software_version' | 'cpu_info'>> {
    /** Name of the Klipper application (`app` of printer.info), null for Klipper itself */
    app_name?: string | null
    /** Result of the last endstop query */
    endstops?: PrinterEndstopsStatus
    /** Metadata of the file in print_stats.filename */
    current_file?: GcodeMetadata
    tempHistory?: PrinterTempHistoryState
    /** Subscribed Klipper printer objects, keyed by the object name (e.g. `toolhead` or `gcode_macro START_PRINT`) */
    [key: string]: any // eslint-disable-line @typescript-eslint/no-explicit-any
}

export interface EndstopItem {
    type: 'endstop' | 'probe'
    name: string
    value: string
}

export interface PrinterStateMiscellaneous {
    name: string
    type: string
    power: number
    controllable: boolean
    pwm: boolean
    rpm: number
    scale: number
    object: Record<string, unknown>
    config: Record<string, unknown>
    off_below?: number
    max_power?: number
}

export interface PrinterStateMiscellaneousSensor {
    type: string
    name: string
    value: number
    unit: string
}

export interface PrinterStateFilamentSensors {
    type: string
    name: string
    enabled: boolean
    filament_detected: boolean
    filament_diameter?: number
}

export interface PrinterStateBedMeshProfile {
    points: number[][]
    mesh_params: {
        min_x: number
        max_x: number
        min_y: number
        max_y: number
        x_count: number
        y_count: number
        mesh_x_pps: number
        mesh_y_pps: number
        algo: 'bicubic' | 'lagrange'
        tension: number
    }
}

export interface PrinterStateMacroParam {
    type: 'int' | 'double' | 'string' | null
    default: string | null
}

export type PrinterStateMacroParams = {
    [key: string]: PrinterStateMacroParam
} | null

export interface PrinterStateMacro {
    name: string
    description: string | null
    prop: {
        [key: string]: unknown
    }
    variables: {
        [key: string]: unknown
    }
    params: PrinterStateMacroParams
}

export interface PrinterStateKlipperConfig {
    [key: string]: unknown
}

/** Formatted values of a temperature sensor (temperature without, min/max with one decimal) */
export interface PrinterStateTempSensorReading {
    temperature: string
    measured_min_temp: string | null
    measured_max_temp: string | null
}

export interface PrinterConfigMcuTempSensor {
    sensor_type?: string
    sensor_mcu?: string
    [key: string]: unknown
}

export interface PrinterTempSensorObject {
    temperature?: number
    measured_min_temp?: number
    measured_max_temp?: number
    [key: string]: unknown
}

export interface McuTempSensorEntry {
    key: string
    settings: PrinterConfigMcuTempSensor
    object: PrinterTempSensorObject
}

export interface PrinterStateMcu {
    name: string
    mcu_constants: { [key: string]: string | number }
    last_stats: { [key: string]: number }
    version: string
    chip: string | null
    freq: number | null
    freqFormat: string
    awake: string
    load: string
    loadPercent: number
    loadProgressColor: string
    tempSensor: PrinterStateTempSensorReading | null
}

export interface PrinterStateKlipperConfigWarning {
    message: string
    option: string
    section: string
    type: 'deprecated_value' | 'deprecated_option' | 'runtime_warning'
    value: string
}

export type PrinterConfigNumberLike = number | string

export interface ExtruderConfigSettings {
    pressure_advance: PrinterConfigNumberLike
    pressure_advance_smooth_time: PrinterConfigNumberLike
    step_pin: string
    dir_pin: string
    rotation_distance: PrinterConfigNumberLike
    microsteps: PrinterConfigNumberLike
    full_steps_per_rotation: PrinterConfigNumberLike
    gear_ratio: string | number[][]
    enable_pin: string
    sensor_type: string
    pullup_resistor: PrinterConfigNumberLike
    sensor_pin: string
    min_temp: PrinterConfigNumberLike
    max_temp: PrinterConfigNumberLike
    min_extrude_temp: PrinterConfigNumberLike
    max_power: PrinterConfigNumberLike
    smooth_time: PrinterConfigNumberLike
    control: string
    pid_kp: PrinterConfigNumberLike
    pid_ki: PrinterConfigNumberLike
    pid_kd: PrinterConfigNumberLike
    heater_pin: string
    pwm_cycle_time: PrinterConfigNumberLike
    nozzle_diameter: PrinterConfigNumberLike
    filament_diameter: PrinterConfigNumberLike
    max_extrude_cross_section: PrinterConfigNumberLike
    max_extrude_only_velocity: PrinterConfigNumberLike
    max_extrude_only_accel: PrinterConfigNumberLike
    max_extrude_only_distance: PrinterConfigNumberLike
    instantaneous_corner_velocity: PrinterConfigNumberLike
}

export interface PrinterStateExtruder {
    key: string
    name: string
    filamentDiameter: number
    minExtrudeTemp: number
    nozzleDiameter: number
    maxExtrudeOnlyDistance: number
}
