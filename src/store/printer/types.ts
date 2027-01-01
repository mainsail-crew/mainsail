import type { PrinterTempHistoryState } from '@/store/printer/tempHistory/types'
import type { PrinterEndstopsStatus, PrinterInfo } from '@/types/moonraker/PrinterRPC'
import type { GcodeMetadata } from '@/types/moonraker/FileManagerRPC'
import type { KlipperPrinterObjectMap } from '@/types/klipper'
import type { GcodeMacroStatus } from '@/types/klipper/status'
import type { GcodeMacroSettings, TemperatureSensorSettings } from '@/types/klipper/settings'

export interface VTextareaType extends HTMLInputElement {
    $refs: {
        input: HTMLTextAreaElement
    }
}

/** The subscribed Klipper printer objects (e.g. `toolhead` or `gcode_macro START_PRINT`) and the printer info */
export interface PrinterState
    extends Partial<KlipperPrinterObjectMap>, Partial<Pick<PrinterInfo, 'hostname' | 'software_version' | 'cpu_info'>> {
    /** Name of the Klipper application (`app` of printer.info), null for Klipper itself */
    app_name?: string | null
    /** Result of the last endstop query */
    endstops?: PrinterEndstopsStatus
    /** Metadata of the file in print_stats.filename */
    current_file?: GcodeMetadata
    /** Printer objects, that are not typed (e.g. of unknown extensions) */
    [key: string]: unknown
}

/** The state of the printer module including the state of its sub modules */
export interface PrinterStateWithModules extends PrinterState {
    tempHistory: PrinterTempHistoryState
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
    rpm: number | null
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
    prop: GcodeMacroSettings
    variables: GcodeMacroStatus
    params: PrinterStateMacroParams
}

/** Formatted values of a temperature sensor (temperature without, min/max with one decimal) */
export interface PrinterStateTempSensorReading {
    temperature: string
    measured_min_temp: string | null
    measured_max_temp: string | null
}

export interface McuTempSensorEntry {
    key: string
    settings: Partial<TemperatureSensorSettings>
    object: unknown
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

export interface PrinterStateExtruder {
    key: string
    name: string
    filamentDiameter: number
    minExtrudeTemp: number
    nozzleDiameter: number
    maxExtrudeOnlyDistance: number
}
