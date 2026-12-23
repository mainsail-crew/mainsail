import type { PrinterState, PrinterStateMiscellaneous, PrinterStateTempSensorReading } from '@/store/printer/types'
import type { TemperatureSensorStatus } from '@/types/klipper/status'
import type { PrinterObjectsStatus } from '@/types/moonraker/PrinterRPC'

/*
 * Constants
 */

/** Printer object types, that are not subscribed */
export const SUBSCRIPTION_BLOCKLIST = ['menu']
export const EXTRUDER_OBJECT = /^extruder\d*$/
/** can_extrude is outdated in the subscription response after a Klipper restart, so it is queried again later */
export const CAN_EXTRUDE_REFRESH_DELAY = 200
export const EMERGENCY_STOP_COMMAND = 'm112'

export const MACRO_PREFIX = 'gcode_macro '
export const MISCELLANEOUS_OBJECTS = [
    'controller_fan',
    'heater_fan',
    'fan_generic',
    'fan',
    'output_pin',
    'pwm_tool',
    'pwm_cycle_time',
]
export const CONTROLLABLE_FANS = ['fan_generic', 'fan']
export const PIN_OBJECTS = ['output_pin', 'pwm_tool', 'pwm_cycle_time']
export const PWM_ONLY_OBJECTS = ['pwm_tool', 'pwm_cycle_time']
/** The part cooling fan is set with M106, which expects a value from 0 to 255 */
export const FAN_SCALE = 255
export const MISCELLANEOUS_SENSOR_OBJECTS = ['load_cell']
export const FILAMENT_SENSOR_OBJECTS = [
    'filament_switch_sensor',
    'filament_motion_sensor',
    'hall_filament_width_sensor',
]
export const TEMP_SENSOR_OBJECTS = ['temperature_sensor', 'temperature_fan']
export const HOST_TEMP_SENSOR_TYPES = ['rpi_temperature', 'temperature_host']
export const MCU_TEMP_SENSOR_TYPE = 'temperature_mcu'
/** The MCU load is reported in relation to this task time (in seconds) */
export const MCU_TASK_TIME = 0.0025
/** The awake time is summed up over a 5 seconds period */
export const MCU_AWAKE_PERIOD = 5
export const MCU_LOAD_ERROR = 0.95
export const MCU_LOAD_WARNING = 0.8
export const DEFAULT_MAX_TEMP = 300
export const MAX_TEMP_MARGIN = 10
/** Higher values are placeholders (e.g. for sensors without limits) and are ignored */
export const MAX_TEMP_LIMIT = 10000
export const EXTRUDER_SETTINGS = /^extruder\d?$/

/*
 * Logging
 */

const LOG_PREFIX = '[Printer]'
export const logDebug = (...args: unknown[]) => window.console.debug(LOG_PREFIX, ...args)
export const logError = (...args: unknown[]) => window.console.error(LOG_PREFIX, ...args)

/*
 * G-Code viewer cache
 */

/** Values of the printer config, that the G-Code viewer caches to show them without a connected printer */
export const gcodeviewerCacheUpdate = (status: PrinterObjectsStatus): Record<string, unknown> => {
    const settings = status.configfile?.settings as Record<string, Record<string, unknown>> | undefined
    const update: Record<string, unknown> = {}

    if (settings?.printer?.kinematics) update.kinematics = settings.printer.kinematics
    if (status.toolhead?.axis_maximum) update.axis_maximum = status.toolhead.axis_maximum
    if (status.toolhead?.axis_minimum) update.axis_minimum = status.toolhead.axis_minimum

    return update
}

/*
 * Printer objects
 */

/** Splits a printer object name like `output_pin led` into its type and name (the type, if there is no name) */
export const splitObjectName = (key: string): { type: string; name: string } => {
    const [type, ...name] = key.split(' ')

    return { type, name: name.length ? name.join(' ') : type }
}

export type PrinterObject = Record<string, unknown>

export const isPlainObject = (value: unknown): value is PrinterObject =>
    typeof value === 'object' && value !== null && !Array.isArray(value)

/** All printer objects with one of the given types (e.g. `fan` or `output_pin`) */
export const findObjects = (
    state: PrinterState,
    types: string[]
): { key: string; type: string; name: string; status: PrinterObject }[] =>
    Object.entries(state).flatMap(([key, status]) => {
        const { type, name } = splitObjectName(key)
        if (!types.includes(type) || !isPlainObject(status)) return []

        return [{ key, type, name, status }]
    })

/** Config settings of a section, an empty object if the section doesn't exist */
export const sectionSettings = (state: PrinterState, key: string): PrinterObject =>
    state.configfile?.settings?.[key.toLowerCase()] ?? {}

/** Finds the state key of a config section, the config keys are lowercase, the state keys keep their case */
export const findStateKey = (state: PrinterState, configKey: string): string | null => {
    const lowerKey = configKey.toLowerCase()

    return Object.keys(state).find((key) => key.toLowerCase() === lowerKey) ?? null
}

/*
 * Formatting, sorting and time estimation
 */

export const formatTempSensorReading = (object: unknown): PrinterStateTempSensorReading | null => {
    if (!isPlainObject(object)) return null

    const sensor = object as Partial<TemperatureSensorStatus>
    if (typeof sensor.temperature !== 'number') return null

    return {
        temperature: sensor.temperature.toFixed(0),
        measured_min_temp: sensor.measured_min_temp?.toFixed(1) ?? null,
        measured_max_temp: sensor.measured_max_temp?.toFixed(1) ?? null,
    }
}

export const sortMiscellaneous = (a: PrinterStateMiscellaneous, b: PrinterStateMiscellaneous): number => {
    if (a.type === 'fan') return -1
    if (b.type === 'fan') return 1
    if (a.pwm !== b.pwm) return a.pwm ? -1 : 1
    if (a.controllable !== b.controllable) return a.controllable ? -1 : 1

    const nameA = a.name.toUpperCase()
    const nameB = b.name.toUpperCase()
    if (nameA < nameB) return -1
    if (nameA > nameB) return 1

    return 0
}

/**
 * Calculates the layer number at a Z height, 0 if the layer heights are missing or invalid.
 */
export const calcLayerNumber = (z: number, firstLayerHeight?: number, layerHeight?: number): number => {
    if (firstLayerHeight === undefined || layerHeight === undefined || layerHeight <= 0) return 0

    return Math.max(0, Math.round((z - firstLayerHeight) / layerHeight) + 1)
}

/** Averages the remaining times, that are selected in the GUI settings and available */
export const averageTimes = (times: Record<string, number>, selected: string[]): number => {
    const values = selected.map((type) => times[type] ?? 0).filter((time) => time > 0)
    if (!values.length) return 0

    return values.reduce((sum, time) => sum + time, 0) / values.length
}
