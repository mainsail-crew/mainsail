import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import Vue from 'vue'
import Vuex, { Store } from 'vuex'
import { getters } from '@/store/printer/getters'
import type { PrinterState } from '@/store/printer/types'
import type { RootState } from '@/store/types'

Vue.use(Vuex)

/** Printer objects in the tests only contain the fields, that are needed by the getters */
// eslint-disable-next-line @typescript-eslint/no-explicit-any
type PrinterFixture = Record<string, any>

type GuiGeneral = { calcPrintProgress?: string; calcEstimateTime?: string[]; calcEtaTime?: string[] }

const createStore = (state: PrinterFixture, general: GuiGeneral = {}) =>
    new Store({
        state: () => ({ gui: { general } }) as unknown as RootState,
        getters: { 'gui/getHours12Format': () => false },
        modules: { printer: { namespaced: true, state: () => state as PrinterState, getters } },
    })

const getter = <T>(state: PrinterFixture, name: string, general: GuiGeneral = {}): T =>
    createStore(state, general).getters[`printer/${name}`] as T

describe('printer/estimatedTimeEtaFormatted', () => {
    beforeEach(() => {
        vi.useFakeTimers()
    })

    afterEach(() => {
        vi.useRealTimers()
    })

    const runGetter = (eta: number, hours12Format = false) => {
        const moduleGetters = {
            estimatedTimeEta: eta,
        } as Record<string, number>

        const rootGetters = {
            'gui/getHours12Format': hours12Format,
        } as Record<string, boolean>

        return getters.estimatedTimeEtaFormatted({} as PrinterState, moduleGetters, {} as RootState, rootGetters)
    }

    it('returns "--" when eta is not in the future', () => {
        vi.setSystemTime(new Date(2024, 0, 1, 10, 0, 0))

        const eta = new Date(2024, 0, 1, 10, 0, 0).getTime()
        expect(runGetter(eta)).toBe('--')

        const eta2 = new Date(2024, 0, 1, 9, 0, 0).getTime()
        expect(runGetter(eta2)).toBe('--')
    })

    it('formats time in 24-hour mode without day offset', () => {
        vi.setSystemTime(new Date(2024, 0, 1, 10, 0, 0))

        const eta = new Date(2024, 0, 1, 16, 5, 0).getTime()
        expect(runGetter(eta)).toBe('16:05')
    })

    it('formats time in 24-hour mode with day offset case 1', () => {
        vi.setSystemTime(new Date(2024, 0, 1, 22, 0, 0))
        const eta = new Date(2024, 0, 2, 1, 0, 0).getTime()
        expect(runGetter(eta)).toBe('01:00 +1')
    })

    it('formats time in 24-hour mode with day offset case 2', () => {
        vi.setSystemTime(new Date(2023, 11, 31, 22, 0, 0))
        const eta = new Date(2024, 0, 1, 0, 0, 0).getTime()
        expect(runGetter(eta)).toBe('00:00 +1')
    })

    it('formats time in 24-hour mode with day offset case 3', () => {
        vi.setSystemTime(new Date(2024, 0, 1, 22, 0, 0))
        const eta = new Date(2024, 0, 3, 1, 0, 0).getTime()
        expect(runGetter(eta)).toBe('01:00 +2')
    })

    it('formats time in 24-hour mode with day offset case 4', () => {
        vi.setSystemTime(new Date(2024, 0, 1, 1, 0, 0))
        const eta = new Date(2025, 0, 1, 1, 0, 0).getTime()
        expect(runGetter(eta)).toBe('01:00 +366') // 2024 is a leap year thats why +366
    })

    it('formats time in 24-hour mode with day offset', () => {
        vi.setSystemTime(new Date(2024, 0, 1, 22, 0, 0))
        const eta = new Date(2024, 0, 2, 1, 0, 0).getTime()
        expect(runGetter(eta)).toBe('01:00 +1')

        const eta2 = new Date(2024, 0, 2, 0, 0, 0).getTime()
        expect(runGetter(eta2)).toBe('00:00 +1')
    })

    it('formats time in 12-hour mode without day offset', () => {
        vi.setSystemTime(new Date(2024, 0, 1, 10, 0, 0))

        const eta = new Date(2024, 0, 1, 16, 5, 0).getTime()
        expect(runGetter(eta, true)).toBe('04:05 PM')
    })

    it('formats time in 12-hour mode with day offset', () => {
        vi.setSystemTime(new Date(2024, 0, 1, 23, 30, 0))

        const eta = new Date(2024, 0, 2, 1, 0, 0).getTime()
        expect(runGetter(eta, true)).toBe('01:00 AM +1')
    })
})

describe('printer/getters', () => {
    describe('print progress', () => {
        const file = { filename: 'a.gcode', modified: 0, size: 1000, gcode_start_byte: 100, gcode_end_byte: 1100 }
        const state = (): PrinterFixture => ({
            print_stats: { filename: 'a.gcode', filament_used: 300, print_duration: 100 },
            virtual_sdcard: { file_position: 600, progress: 0.6 },
            display_status: { progress: 0.4 },
            current_file: file,
        })

        it('uses the file position relative to the gcode bytes by default', () => {
            expect(getter(state(), 'printPercent')).toBe(0.5)
        })

        it('falls back to the absolute progress, if the current file is another file', () => {
            const printer = state()
            printer.print_stats.filename = 'b.gcode'

            expect(getter(printer, 'printPercent')).toBe(0.6)
        })

        it('clamps the relative progress to the gcode bytes', () => {
            const printer = state()
            printer.virtual_sdcard.file_position = 50
            expect(getter(printer, 'printPercent')).toBe(0)

            printer.virtual_sdcard.file_position = 1200
            expect(getter(printer, 'printPercent')).toBe(1)
        })

        it('uses the method selected in the GUI settings', () => {
            expect(getter(state(), 'printPercent', { calcPrintProgress: 'file-absolute' })).toBe(0.6)
            expect(getter(state(), 'printPercent', { calcPrintProgress: 'slicer' })).toBe(0.4)

            const printer = state()
            printer.current_file = { ...file, filament_total: 1000 }
            expect(getter(printer, 'printPercent', { calcPrintProgress: 'filament' })).toBe(0.3)
        })

        it('caps the filament progress at 1', () => {
            const printer = state()
            printer.current_file = { ...file, filament_total: 100 }

            expect(getter(printer, 'printPercentByFilament')).toBe(1)
        })
    })

    describe('layers', () => {
        const file = { filename: 'a.gcode', modified: 0, size: 1, first_layer_height: 0.3, layer_height: 0.2 }

        it('prefers the layer info of print_stats', () => {
            const state = { print_stats: { info: { total_layer: 50, current_layer: 10 } }, current_file: file }

            expect(getter(state, 'printMaxLayers')).toBe(50)
            expect(getter(state, 'printCurrentLayer')).toBe(10)
        })

        it('calculates the layers from the file metadata and the gcode position', () => {
            const state = {
                print_stats: { info: { total_layer: null, current_layer: null }, print_duration: 10 },
                gcode_move: { gcode_position: [0, 0, 1.1, 0] },
                current_file: { ...file, object_height: 10.1 },
            }

            expect(getter(state, 'printMaxLayers')).toBe(50)
            expect(getter(state, 'printCurrentLayer')).toBe(5)
        })

        it('uses the layer count of the file metadata', () => {
            expect(getter({ current_file: { ...file, layer_count: 42 } }, 'printMaxLayers')).toBe(42)
        })

        it('caps the current layer at the max layers', () => {
            const state = {
                print_stats: { print_duration: 10 },
                gcode_move: { gcode_position: [0, 0, 20, 0] },
                current_file: { ...file, object_height: 10.1 },
            }

            expect(getter(state, 'printCurrentLayer')).toBe(50)
        })

        it.each([
            [0.2, 0.2],
            [0.24, 0.2],
            [0.2, 0.12],
            [0.3, 0.3],
        ])('is not affected by float errors (first layer %s, layer height %s)', (first_layer_height, layer_height) => {
            for (let layer = 1; layer <= 500; layer++) {
                const z = Number((first_layer_height + (layer - 1) * layer_height).toFixed(3))
                const heights = { first_layer_height, layer_height }
                const state = {
                    print_stats: { print_duration: 10 },
                    gcode_move: { gcode_position: [0, 0, z, 0] },
                }

                expect(getter({ current_file: { ...heights, object_height: z } }, 'printMaxLayers')).toBe(layer)
                expect(getter({ ...state, current_file: { ...heights, layer_count: 1000 } }, 'printCurrentLayer')).toBe(
                    layer
                )
            }
        })

        it('stays on the current layer during a small z-hop', () => {
            const state = {
                print_stats: { print_duration: 10 },
                gcode_move: { gcode_position: [0, 0, 1.08, 0] },
                current_file: { first_layer_height: 0.2, layer_height: 0.2, layer_count: 50 },
            }

            expect(getter(state, 'printCurrentLayer')).toBe(5)
        })

        it.each([0, -0.2])('returns 0 with the invalid layer height %s', (layer_height) => {
            const state = {
                print_stats: { print_duration: 10 },
                gcode_move: { gcode_position: [0, 0, 1, 0] },
                current_file: { first_layer_height: 0.2, layer_height, object_height: 10 },
            }

            expect(getter(state, 'printMaxLayers')).toBe(0)
            expect(
                getter({ ...state, current_file: { ...state.current_file, layer_count: 50 } }, 'printCurrentLayer')
            ).toBe(0)
        })

        it('returns 0 without layer info', () => {
            expect(getter({}, 'printMaxLayers')).toBe(0)
            expect(getter({}, 'printCurrentLayer')).toBe(0)
        })
    })

    describe('macros', () => {
        const state = (): PrinterFixture => ({
            'gcode_macro PRINT_START': { var: 1 },
            'gcode_macro _HIDDEN': {},
            'gcode_macro G28': {},
            'gcode_macro cancel': {},
            configfile: {
                settings: {
                    'gcode_macro print_start': { gcode: '{params.TEMP|int}' },
                    'gcode_macro g28': { gcode: 'G28', rename_existing: 'G28.1' },
                    'gcode_macro cancel': { gcode: 'CANCEL_PRINT' },
                },
            },
            gcode: { commands: { PRINT_START: { help: 'Start the print' } } },
        })

        it('lists visible macros sorted by name', () => {
            const macros = getter<{ name: string }[]>(state(), 'macros')

            expect(macros).toEqual([
                { name: 'cancel', description: null, prop: { gcode: 'CANCEL_PRINT' }, params: null, variables: {} },
                {
                    name: 'PRINT_START',
                    description: 'Start the print',
                    prop: { gcode: '{params.TEMP|int}' },
                    params: { TEMP: { type: 'int', default: null } },
                    variables: { var: 1 },
                },
            ])
        })

        it('finds a macro case insensitive and returns null if it does not exist', () => {
            const getMacro = getter<(name: string) => { name: string } | null>(state(), 'getMacro')

            expect(getMacro('print_start')?.name).toBe('PRINT_START')
            expect(getMacro('missing')).toBeNull()
        })
    })

    it('lists the miscellaneous objects sorted by type, pwm, controllable and name', () => {
        const state = {
            'output_pin led': { value: 0.5 },
            'output_pin _hidden': { value: 0 },
            'heater_fan hotend': { speed: 1, rpm: null },
            'fan_generic aux': { speed: 0.2, rpm: 3000 },
            fan: { speed: 0.4 },
            configfile: {
                settings: {
                    'output_pin led': { pwm: true, scale: 100 },
                    'fan_generic aux': { off_below: 0.1, max_power: 0.8 },
                },
            },
        }

        const miscellaneous = getter<Record<string, unknown>[]>(state, 'miscellaneous')

        expect(miscellaneous.map((object) => object.name)).toEqual(['fan', 'aux', 'led', 'hotend'])
        expect(miscellaneous[0]).toMatchObject({ type: 'fan', power: 0.4, scale: 255, controllable: true, pwm: true })
        expect(miscellaneous[1]).toMatchObject({ rpm: 3000, off_below: 0.1, max_power: 0.8 })
        expect(miscellaneous[2]).toMatchObject({ type: 'output_pin', power: 0.5, pwm: true, scale: 100 })
        expect(miscellaneous[3]).toMatchObject({ controllable: false, pwm: false, rpm: null })
    })

    it('lists the miscellaneous sensors', () => {
        const state = { 'load_cell scale': { force_g: 12.5 }, 'load_cell _hidden': { force_g: 1 } }

        expect(getter(state, 'miscellaneousSensors')).toEqual([
            { name: 'scale', type: 'load_cell', value: 12.5, unit: 'g' },
        ])
    })

    it('lists the filament sensors sorted by name', () => {
        const state = {
            'filament_switch_sensor runout': { enabled: true, filament_detected: false },
            hall_filament_width_sensor: { enabled: true, filament_detected: true, Diameter: 1.74 },
        }

        expect(getter(state, 'filamentSensors')).toEqual([
            {
                type: 'hall_filament_width_sensor',
                name: 'hall_filament_width_sensor',
                enabled: true,
                filament_detected: true,
                filament_diameter: 1.74,
            },
            {
                type: 'filament_switch_sensor',
                name: 'runout',
                enabled: true,
                filament_detected: false,
                filament_diameter: undefined,
            },
        ])
    })

    describe('temperature sensors', () => {
        const state = (): PrinterFixture => ({
            mcu: {
                mcu_version: 'v0.12.0-1-gabcdef-dirty-extra',
                mcu_constants: { MCU: 'stm32f446xx' },
                last_stats: { freq: 180000000, mcu_awake: 0.5, mcu_task_avg: 0.0001, mcu_task_stddev: 0.0001 },
            },
            'mcu EBB': { app: 'Kalico', mcu_version: 'v1', mcu_constants: {}, last_stats: {} },
            'temperature_sensor MCU_Temp': { temperature: 45.44, measured_min_temp: 30.06, measured_max_temp: 50 },
            'temperature_sensor Host': { temperature: 50.6 },
            configfile: {
                settings: {
                    'temperature_sensor mcu_temp': { sensor_type: 'temperature_mcu', sensor_mcu: 'mcu' },
                    'temperature_sensor host': { sensor_type: 'temperature_host' },
                },
            },
        })

        it('lists the mcus with their load and temperature', () => {
            const [mcu, ebb] = getter<Record<string, unknown>[]>(state(), 'mcus')

            expect(mcu).toMatchObject({
                name: 'mcu',
                version: 'v0.12.0-1-gabcdef-dirty',
                chip: 'stm32f446xx',
                freq: 180000000,
                awake: '0.10',
                load: '0.12',
                loadPercent: 12,
                loadProgressColor: 'primary',
                tempSensor: { temperature: '45', measured_min_temp: '30.1', measured_max_temp: '50.0' },
            })
            expect(ebb).toMatchObject({ version: 'Kalico v1', chip: null, freq: null, tempSensor: null })
        })

        it('returns the host temperature sensor or null', () => {
            expect(getter(state(), 'hostTempSensor')).toEqual({
                temperature: '51',
                measured_min_temp: null,
                measured_max_temp: null,
            })
            expect(getter({}, 'hostTempSensor')).toBeNull()
        })
    })

    it('lists the extruders sorted by key', () => {
        const extruder = {
            filament_diameter: 1.75,
            nozzle_diameter: 0.4,
            min_extrude_temp: 170,
            max_extrude_only_distance: 50,
        }
        const state = {
            configfile: { settings: { extruder1: extruder, extruder, extruder_stepper: {}, 'extruder_stepper x': {} } },
        }

        expect(getter<{ key: string; name: string }[]>(state, 'extruders').map(({ key, name }) => [key, name])).toEqual(
            [
                ['extruder', 'Extruder 0'],
                ['extruder1', 'Extruder 1'],
            ]
        )
    })

    it('checks if the active extruder can extrude', () => {
        expect(
            getter({ toolhead: { extruder: 'extruder1' }, extruder1: { can_extrude: true } }, 'isExtrudePossible')
        ).toBe(true)
        expect(getter({}, 'isExtrudePossible')).toBe(false)
    })

    it('returns the highest max_temp of all sensors plus a margin', () => {
        const state = {
            heaters: { available_sensors: ['extruder', 'heater_bed', 'temperature_sensor x'] },
            configfile: {
                settings: { extruder: { max_temp: 280.4 }, heater_bed: { max_temp: 120 }, 'temperature_sensor x': {} },
            },
        }

        expect(getter(state, 'maxTemp')).toBe(290)
        expect(getter({}, 'maxTemp')).toBe(300)
    })

    describe('config', () => {
        const state = {
            configfile: {
                config: { virtual_sdcard: {}, pause_resume: {}, 'gcode_macro PAUSE': {}, display_status: {} },
                settings: { quad_gantry_level: {}, z_tilt: {}, firmware_retraction: {} },
            },
        }

        it('checks config sections case insensitive', () => {
            const hasConfigSection = getter<(name: string) => boolean>(state, 'hasConfigSection')

            expect(getter(state, 'hasPrinterConfig')).toBe(true)
            expect(hasConfigSection('gcode_macro pause')).toBe(true)
            expect(hasConfigSection('bed_mesh')).toBe(false)
            expect(getter({}, 'hasPrinterConfig')).toBe(false)
        })

        it('lists the missing config sections', () => {
            expect(getter(state, 'missingConfigSections')).toEqual(['gcode_macro resume', 'gcode_macro cancel_print'])
            expect(getter({}, 'missingConfigSections')).toContain('display_status')
        })

        it('checks the available leveling and calibration features', () => {
            expect(getter(state, 'hasQuadGantryLevel')).toBe(true)
            expect(getter(state, 'hasFirmwareRetraction')).toBe(true)
            expect(getter(state, 'hasBedScrews')).toBe(false)
            expect(getter(state, 'hasScrewsTiltAdjust')).toBe(false)
            expect(getter(state, 'hasBedTilt')).toBe(false)
            expect(getter(state, 'hasDeltaCalibrate')).toBe(false)
            expect(getter({}, 'hasQuadGantryLevel')).toBe(false)
        })

        it('prefers the G-Code commands to check for Z tilt', () => {
            expect(getter(state, 'hasZTilt')).toBe(true)
            expect(getter({ ...state, gcode: { commands: { G28: {} } } }, 'hasZTilt')).toBe(false)
            expect(getter({ gcode: { commands: { Z_TILT_ADJUST: {} } } }, 'hasZTilt')).toBe(true)
        })

        it('returns the kinematics, null if the printer section is not loaded', () => {
            expect(getter({ configfile: { settings: { printer: { kinematics: 'corexy' } } } }, 'kinematics')).toBe(
                'corexy'
            )
            expect(getter({ configfile: { settings: { printer: {} } } }, 'kinematics')).toBe('none')
            expect(getter({}, 'kinematics')).toBeNull()
        })
    })

    describe('estimated times', () => {
        beforeEach(() => {
            vi.useFakeTimers()
            vi.setSystemTime(new Date(2024, 0, 1, 12, 0, 0))
        })

        afterEach(() => {
            vi.useRealTimers()
        })

        const state = (): PrinterFixture => ({
            print_stats: { filename: 'a.gcode', print_duration: 100, filament_used: 250 },
            virtual_sdcard: { progress: 0.25 },
            current_file: { filename: 'a.gcode', modified: 0, size: 1, filament_total: 1000, estimated_time: 500 },
        })

        it('calculates the remaining time of each method in seconds', () => {
            const general = { calcPrintProgress: 'file-absolute' }

            expect(getter(state(), 'estimatedTimeFile', general)).toBe(300)
            expect(getter(state(), 'estimatedTimeFilament')).toBe(300)
            expect(getter(state(), 'estimatedTimeSlicer')).toBe(400)
        })

        it('returns 0 for the filament estimation, if no filament is used yet', () => {
            const printer = state()
            printer.print_stats.filament_used = 0

            expect(getter(printer, 'estimatedTimeFilament')).toBe(0)
        })

        it('averages the remaining times of the selected methods', () => {
            const general = {
                calcPrintProgress: 'file-absolute',
                calcEstimateTime: ['file', 'filament', 'slicer'],
                calcEtaTime: ['filament', 'slicer'],
            }

            // the slicer estimation is not supported for the remaining time
            expect(getter(state(), 'estimatedTimeAvg', general)).toBe(300)
            expect(getter(state(), 'estimatedTimeEta', general)).toBe(Date.now() + 350 * 1000)
        })

        it('returns 0 without an estimation', () => {
            expect(getter({}, 'estimatedTimeAvg', { calcEstimateTime: ['file'] })).toBe(0)
            expect(getter({}, 'estimatedTimeEta', { calcEtaTime: ['file'] })).toBe(0)
        })
    })
})
