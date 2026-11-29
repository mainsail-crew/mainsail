import { checkKlipperConfigModules } from '@/store/variables'
import { GetterTree } from 'vuex'
import {
    McuTempSensorEntry,
    PrinterConfigMcuTempSensor,
    PrinterState,
    PrinterStateExtruder,
    PrinterStateFilamentSensors,
    PrinterStateMacro,
    PrinterStateMcu,
    PrinterStateMiscellaneous,
    PrinterStateMiscellaneousSensor,
    PrinterStateTempSensorReading,
    PrinterTempSensorObject,
} from '@/store/printer/types'
import { caseInsensitiveSort, formatEta, formatFrequency, getMacroParams } from '@/plugins/helpers'
import { RootState } from '@/store/types'

const MACRO_PREFIX = 'gcode_macro '
const MISCELLANEOUS_OBJECTS = [
    'controller_fan',
    'heater_fan',
    'fan_generic',
    'fan',
    'output_pin',
    'pwm_tool',
    'pwm_cycle_time',
]
const CONTROLLABLE_FANS = ['fan_generic', 'fan']
const PIN_OBJECTS = ['output_pin', 'pwm_tool', 'pwm_cycle_time']
const PWM_ONLY_OBJECTS = ['pwm_tool', 'pwm_cycle_time']
/** The part cooling fan is set with M106, which expects a value from 0 to 255 */
const FAN_SCALE = 255
const MISCELLANEOUS_SENSOR_OBJECTS = ['load_cell']
const FILAMENT_SENSOR_OBJECTS = ['filament_switch_sensor', 'filament_motion_sensor', 'hall_filament_width_sensor']
const TEMP_SENSOR_OBJECTS = ['temperature_sensor', 'temperature_fan']
const HOST_TEMP_SENSOR_TYPES = ['rpi_temperature', 'temperature_host']
const MCU_TEMP_SENSOR_TYPE = 'temperature_mcu'
/** The MCU load is reported in relation to this task time (in seconds) */
const MCU_TASK_TIME = 0.0025
/** The awake time is summed up over a 5 seconds period */
const MCU_AWAKE_PERIOD = 5
const MCU_LOAD_ERROR = 0.95
const MCU_LOAD_WARNING = 0.8
const DEFAULT_MAX_TEMP = 300
const MAX_TEMP_MARGIN = 10
/** Higher values are placeholders (e.g. for sensors without limits) and are ignored */
const MAX_TEMP_LIMIT = 10000
const EXTRUDER_SETTINGS = /^extruder\d?$/

/** Splits a printer object name like `output_pin led` into its type and name (the type, if there is no name) */
const splitObjectName = (key: string): { type: string; name: string } => {
    const [type, ...name] = key.split(' ')

    return { type, name: name.length ? name.join(' ') : type }
}

/** Finds the state key of a config section, the config keys are lowercase, the state keys keep their case */
const findStateKey = (state: PrinterState, configKey: string): string | null => {
    const lowerKey = configKey.toLowerCase()

    return Object.keys(state).find((key) => key.toLowerCase() === lowerKey) ?? null
}

const formatTempSensorReading = (object: PrinterTempSensorObject): PrinterStateTempSensorReading | null => {
    if (typeof object.temperature !== 'number') return null

    return {
        temperature: object.temperature.toFixed(0),
        measured_min_temp: object.measured_min_temp?.toFixed(1) ?? null,
        measured_max_temp: object.measured_max_temp?.toFixed(1) ?? null,
    }
}

const sortMiscellaneous = (a: PrinterStateMiscellaneous, b: PrinterStateMiscellaneous): number => {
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

/** Averages the remaining times, that are selected in the GUI settings and available */
const averageTimes = (times: Record<string, number>, selected: string[]): number => {
    const values = selected.map((type) => times[type] ?? 0).filter((time) => time > 0)
    if (!values.length) return 0

    return values.reduce((sum, time) => sum + time, 0) / values.length
}

export const getters: GetterTree<PrinterState, RootState> = {
    /** Print progress (0 to 1), calculated with the method selected in the GUI settings */
    printPercent: (state, getters, rootState): number => {
        const type = rootState.gui?.general?.calcPrintProgress ?? 'file-relative'

        switch (type) {
            case 'file-absolute':
                return getters.printPercentByFilePositionAbsolute
            case 'slicer':
                return getters.printPercentBySlicer
            case 'filament':
                return getters.printPercentByFilament
            default:
                return getters.printPercentByFilePositionRelative
        }
    },

    /** Print progress based on the file position, relative to the gcode start and end byte of the file */
    printPercentByFilePositionRelative: (state): number => {
        const file = state.current_file
        const filePosition: number = state.virtual_sdcard?.file_position ?? 0
        const startByte = file?.gcode_start_byte
        const endByte = file?.gcode_end_byte

        if (!file?.filename || !startByte || !endByte || file.filename !== state.print_stats?.filename) {
            return state.virtual_sdcard?.progress ?? 0
        }

        if (filePosition <= startByte) return 0
        if (filePosition >= endByte) return 1

        return (filePosition - startByte) / (endByte - startByte)
    },

    printPercentByFilePositionAbsolute: (state): number => state.virtual_sdcard?.progress ?? 0,

    printPercentBySlicer: (state): number => state.display_status?.progress ?? 0,

    printPercentByFilament: (state): number => {
        const filamentUsed: number | null = state.print_stats?.filament_used ?? null
        const filamentTotal = state.current_file?.filament_total ?? null
        if (filamentUsed === null || filamentTotal === null) return state.virtual_sdcard?.progress ?? 0
        if (filamentTotal === 0) return 0

        return Math.min(filamentUsed / filamentTotal, 1)
    },

    printMaxLayers: (state): number => {
        const totalLayer: number | null = state.print_stats?.info?.total_layer ?? null
        if (totalLayer !== null) return totalLayer

        const file = state.current_file
        if (file?.layer_count) return file.layer_count
        if (file?.first_layer_height === undefined || file.layer_height === undefined) return 0
        if (file.object_height === undefined) return 0

        const max = Math.ceil((file.object_height - file.first_layer_height) / file.layer_height + 1)

        return max > 0 ? max : 0
    },

    printCurrentLayer: (state, getters): number => {
        const currentLayer: number | null = state.print_stats?.info?.current_layer ?? null
        if (currentLayer !== null) return currentLayer

        const file = state.current_file
        if (!(state.print_stats?.print_duration > 0)) return 0
        if (file?.first_layer_height === undefined || file.layer_height === undefined) return 0

        const gcodePositionZ: number = state.gcode_move?.gcode_position?.[2] ?? 0
        const layer = Math.ceil((gcodePositionZ - file.first_layer_height) / file.layer_height + 1)
        if (layer > getters.printMaxLayers) return getters.printMaxLayers

        return layer > 0 ? layer : 0
    },

    /** All visible macros: without a leading `_` and without macros, that rename an existing command */
    macros: (state): PrinterStateMacro[] => {
        const settings = state.configfile?.settings ?? {}
        const commands = state.gcode?.commands ?? {}
        const macros: PrinterStateMacro[] = []

        Object.keys(state)
            .filter((key) => key.toLowerCase().startsWith(MACRO_PREFIX))
            .forEach((key) => {
                const name = key.slice(MACRO_PREFIX.length)
                if (name.startsWith('_')) return

                const macroSettings = settings[key.toLowerCase()] ?? {}
                if ('rename_existing' in macroSettings) return

                macros.push({
                    name,
                    description: commands[name.toUpperCase()]?.help ?? null,
                    prop: macroSettings,
                    params: getMacroParams(macroSettings),
                    variables: state[key] ?? {},
                })
            })

        return caseInsensitiveSort(macros, 'name')
    },

    getMacro:
        (state, getters) =>
        (name: string): PrinterStateMacro | null => {
            const lowerName = name.toLowerCase()
            const macros: PrinterStateMacro[] = getters.macros

            return macros.find((macro) => macro.name.toLowerCase() === lowerName) ?? null
        },

    /** Fans and output pins, that are shown in the miscellaneous panel */
    miscellaneous: (state): PrinterStateMiscellaneous[] => {
        const output: PrinterStateMiscellaneous[] = []
        const allSettings = state.configfile?.settings ?? {}

        for (const [key, value] of Object.entries(state)) {
            const { type, name } = splitObjectName(key)
            if (!MISCELLANEOUS_OBJECTS.includes(type) || name.startsWith('_')) continue

            const settings = allSettings[key.toLowerCase()] ?? {}
            const isPin = PIN_OBJECTS.includes(type)
            const controllable = isPin || CONTROLLABLE_FANS.includes(type)
            let pwm = controllable
            if (isPin) pwm = PWM_ONLY_OBJECTS.includes(type) || (settings.pwm ?? false)

            let scale = type === 'fan' ? FAN_SCALE : 1
            if (isPin && 'scale' in settings) scale = settings.scale ?? 1

            output.push({
                name,
                type,
                power: value.speed ?? value.value ?? 0,
                controllable,
                pwm,
                rpm: value.rpm ?? null,
                scale,
                object: value,
                config: settings,
                off_below: 'off_below' in settings ? (settings.off_below ?? 0) : undefined,
                max_power: 'max_power' in settings ? (settings.max_power ?? 1) : undefined,
            })
        }

        return output.sort(sortMiscellaneous)
    },

    miscellaneousSensors: (state): PrinterStateMiscellaneousSensor[] => {
        const output: PrinterStateMiscellaneousSensor[] = []

        for (const [key, value] of Object.entries(state)) {
            const { type, name } = splitObjectName(key)
            if (!MISCELLANEOUS_SENSOR_OBJECTS.includes(type) || name.startsWith('_')) continue

            // load_cell is the only supported sensor so far
            output.push({ name, type, value: value.force_g ?? NaN, unit: 'g' })
        }

        return caseInsensitiveSort(output, 'type', 'unit', 'name')
    },

    filamentSensors: (state): PrinterStateFilamentSensors[] => {
        const sensors: PrinterStateFilamentSensors[] = []

        for (const [key, value] of Object.entries(state)) {
            const { type, name } = splitObjectName(key)
            if (!FILAMENT_SENSOR_OBJECTS.includes(type)) continue

            sensors.push({
                type,
                name,
                enabled: value.enabled,
                filament_detected: value.filament_detected,
                filament_diameter: value.Diameter,
            })
        }

        return caseInsensitiveSort(sensors, 'name')
    },

    mcus: (state, getters): PrinterStateMcu[] => {
        return Object.keys(state)
            .filter((key) => key === 'mcu' || key.startsWith('mcu '))
            .map((key) => {
                const mcu = state[key]
                const stats = mcu.last_stats ?? {}
                let version = (mcu.mcu_version ?? 'unknown').split('-').slice(0, 4).join('-')
                if ('app' in mcu && mcu.app !== 'Klipper') version = `${mcu.app} ${version}`

                let load = 0
                if (stats.mcu_task_avg && stats.mcu_task_stddev) {
                    load = stats.mcu_task_avg + (3 * stats.mcu_task_stddev) / MCU_TASK_TIME
                }

                let loadProgressColor = 'primary'
                if (load > MCU_LOAD_ERROR) loadProgressColor = 'error'
                else if (load > MCU_LOAD_WARNING) loadProgressColor = 'warning'

                return {
                    name: key,
                    mcu_constants: mcu.mcu_constants,
                    last_stats: mcu.last_stats,
                    version,
                    chip: mcu.mcu_constants?.MCU ?? null,
                    freq: stats.freq ?? null,
                    freqFormat: formatFrequency(stats.freq ?? 0),
                    awake: ((stats.mcu_awake ?? 0) / MCU_AWAKE_PERIOD).toFixed(2),
                    load: load.toFixed(2),
                    loadPercent: load < 1 ? Math.round(load * 100) : 100,
                    loadProgressColor,
                    tempSensor: getters.getMcuTempSensor(key),
                }
            })
    },

    /** Config settings of all sections with one of the given types, keyed by the (lowercase) section name */
    getConfigSettingsByType:
        (state) =>
        (types: string[]): Record<string, Record<string, unknown>> => {
            const settings: Record<string, Record<string, unknown>> = state.configfile?.settings ?? {}

            return Object.fromEntries(Object.entries(settings).filter(([key]) => types.includes(key.split(' ')[0])))
        },

    /** Temperature of the host, if a temperature sensor with a host sensor type is configured */
    hostTempSensor: (state, getters): PrinterStateTempSensorReading | null => {
        const sensors: Record<string, PrinterConfigMcuTempSensor> = getters.getConfigSettingsByType(TEMP_SENSOR_OBJECTS)
        let output: PrinterStateTempSensorReading | null = null

        Object.entries(sensors).forEach(([key, settings]) => {
            if (!HOST_TEMP_SENSOR_TYPES.includes(settings.sensor_type ?? '')) return

            const stateKey = findStateKey(state, key)
            if (stateKey === null) return

            // the last configured sensor wins
            output = formatTempSensorReading(state[stateKey]) ?? output
        })

        return output
    },

    mcuTempSensors: (state, getters): McuTempSensorEntry[] => {
        const sensors: Record<string, PrinterConfigMcuTempSensor> = getters.getConfigSettingsByType(TEMP_SENSOR_OBJECTS)

        return Object.entries(sensors)
            .filter(([, settings]) => settings.sensor_type === MCU_TEMP_SENSOR_TYPE)
            .filter(([, settings]) => typeof settings.sensor_mcu === 'string')
            .map(([key, settings]) => {
                const stateKey = findStateKey(state, key)

                return {
                    key: stateKey ?? '',
                    settings,
                    object: stateKey !== null ? state[stateKey] : {},
                }
            })
    },

    getMcuTempSensor:
        (state, getters) =>
        (mcuName: string): PrinterStateTempSensorReading | null => {
            const sensors: McuTempSensorEntry[] = getters.mcuTempSensors
            let output: PrinterStateTempSensorReading | null = null

            sensors
                .filter((sensor) => mcuName.endsWith(sensor.settings.sensor_mcu ?? ''))
                .forEach((sensor) => {
                    // the last configured sensor wins
                    output = formatTempSensorReading(sensor.object) ?? output
                })

            return output
        },

    extruders: (state): PrinterStateExtruder[] => {
        const settings = state.configfile?.settings ?? {}

        return Object.keys(settings)
            .filter((key) => EXTRUDER_SETTINGS.test(key))
            .sort()
            .map((key) => {
                const extruder = settings[key]

                return {
                    key,
                    name: `Extruder ${key === 'extruder' ? '0' : key.replace('extruder', '')}`,
                    filamentDiameter: extruder.filament_diameter,
                    nozzleDiameter: extruder.nozzle_diameter,
                    minExtrudeTemp: extruder.min_extrude_temp,
                    maxExtrudeOnlyDistance: extruder.max_extrude_only_distance,
                }
            })
    },

    /** Whether the active extruder is hot enough to extrude */
    isExtrudePossible: (state): boolean => {
        const extruderName = state.toolhead?.extruder ?? 'extruder'

        return state[extruderName]?.can_extrude ?? false
    },

    /** Maximum temperature for the temperature chart: the highest max_temp of all sensors plus a margin */
    maxTemp: (state): number => {
        const sensors: string[] = state.heaters?.available_sensors ?? []
        const maxTemps = sensors
            .map((name) => Math.round(state.configfile?.settings?.[name]?.max_temp ?? 0))
            .filter((maxTemp) => maxTemp < MAX_TEMP_LIMIT)
        const maxTemp = Math.max(0, ...maxTemps)

        return maxTemp > 0 ? maxTemp + MAX_TEMP_MARGIN : DEFAULT_MAX_TEMP
    },

    hasPrinterConfig: (state): boolean => Object.keys(state.configfile?.config ?? {}).length > 0,

    hasConfigSection:
        (state) =>
        (name: string): boolean => {
            const lowerName = name.toLowerCase()

            return Object.keys(state.configfile?.config ?? {}).some((section) => section.toLowerCase() === lowerName)
        },

    /** Config sections, that are required by Mainsail, but missing in the Klipper config */
    missingConfigSections: (state, getters): string[] => {
        const missing = checkKlipperConfigModules.filter((section) => !getters.hasConfigSection(section))
        if (!getters.hasConfigSection('display') && !getters.hasConfigSection('display_status')) {
            missing.push('display_status')
        }

        return missing
    },

    /** Remaining print time in seconds, based on the print progress (0 if unknown) */
    estimatedTimeFile: (state, getters): number => {
        const printDuration: number = state.print_stats?.print_duration ?? 0
        const percent: number = getters.printPercent
        if (printDuration <= 0 || percent <= 0) return 0

        return Math.round(printDuration / percent - printDuration)
    },

    /** Remaining print time in seconds, based on the used filament (0 if unknown) */
    estimatedTimeFilament: (state): number => {
        const printDuration: number = state.print_stats?.print_duration ?? 0
        const filamentUsed: number = state.print_stats?.filament_used ?? 0
        const filamentTotal = state.current_file?.filament_total ?? 0
        if (printDuration <= 0 || filamentUsed <= 0 || filamentTotal <= filamentUsed) return 0

        return Math.round(printDuration / (filamentUsed / filamentTotal) - printDuration)
    },

    /** Remaining print time in seconds, based on the slicer estimation (0 if unknown) */
    estimatedTimeSlicer: (state): number => {
        const printDuration: number = state.print_stats?.print_duration ?? 0
        const estimatedTime = state.current_file?.estimated_time ?? 0
        if (printDuration <= 0 || estimatedTime <= 0) return 0

        return Math.round(estimatedTime - printDuration)
    },

    /** Average remaining print time in seconds, of the methods selected in the GUI settings (0 if unknown) */
    estimatedTimeAvg: (state, getters, rootState): number => {
        const selected = (rootState.gui?.general?.calcEstimateTime ?? []).filter((type: string) =>
            ['file', 'filament'].includes(type)
        )

        return averageTimes({ file: getters.estimatedTimeFile, filament: getters.estimatedTimeFilament }, selected)
    },

    /** Estimated end of the print as a timestamp in ms, of the methods selected in the GUI settings (0 if unknown) */
    estimatedTimeEta: (state, getters, rootState): number => {
        const times = {
            file: getters.estimatedTimeFile,
            filament: getters.estimatedTimeFilament,
            slicer: getters.estimatedTimeSlicer,
        }
        const remaining = averageTimes(times, rootState.gui?.general?.calcEtaTime ?? [])
        if (remaining === 0) return 0

        return Math.round(Date.now() + remaining * 1000)
    },

    estimatedTimeEtaFormatted: (state, getters, rootState, rootGetters): string => {
        return formatEta(getters.estimatedTimeEta, rootGetters['gui/getHours12Format'] ?? false)
    },

    /** Kinematics of the printer, null if the printer section isn't loaded yet */
    kinematics: (state): string | null => {
        const printer = state.configfile?.settings?.printer
        if (!printer) return null

        return printer.kinematics ?? 'none'
    },

    hasQuadGantryLevel: (state): boolean => 'quad_gantry_level' in (state.configfile?.settings ?? {}),

    hasZTilt: (state): boolean => {
        // Klipper reports the available commands in gcode.commands
        const commands = state.gcode?.commands ?? null
        if (commands) return 'Z_TILT_ADJUST' in commands

        // fallback for older Klipper versions
        return 'z_tilt' in (state.configfile?.settings ?? {})
    },

    hasBedTilt: (state): boolean => 'bed_tilt' in (state.configfile?.settings ?? {}),

    hasBedScrews: (state): boolean => 'bed_screws' in (state.configfile?.settings ?? {}),

    hasDeltaCalibrate: (state): boolean => 'delta_calibrate' in (state.configfile?.settings ?? {}),

    hasScrewsTiltAdjust: (state): boolean => 'screws_tilt_adjust' in (state.configfile?.settings ?? {}),

    hasFirmwareRetraction: (state): boolean => 'firmware_retraction' in (state.configfile?.settings ?? {}),
}
