import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import type { GetterTree } from 'vuex'
import { getters as moduleGetters } from '@/store/printer/tempHistory/getters'
import { getDefaultState } from '@/store/printer/tempHistory'
import type { PrinterTempHistoryState } from '@/store/printer/tempHistory/types'
import type { RootState } from '@/store/types'
import { serie, sourceEntry } from './fixtures'

/** The tests access the getters by a dynamic name */
const getters: GetterTree<PrinterTempHistoryState, RootState> = moduleGetters

/** Resolves module getters lazily, so getters can depend on each other like in the store */
const createGetters = (
    state: PrinterTempHistoryState,
    rootState: RootState = {} as RootState,
    rootGetters: Record<string, unknown> = {}
): Record<string, unknown> => {
    const resolved: Record<string, unknown> = {}
    Object.keys(getters).forEach((name) => {
        Object.defineProperty(resolved, name, {
            get: () => getters[name](state, resolved, rootState, rootGetters),
        })
    })

    return resolved
}

const stateWithSeries = (...names: string[]): PrinterTempHistoryState => ({
    ...getDefaultState(),
    series: names.map((name) => serie(name, name.startsWith('extruder-') ? '#ff0000' : '#ffffff')),
})

const rootState = (overrides: { tempchart?: Record<string, unknown>; printer?: Record<string, unknown> } = {}) =>
    ({
        printer: {
            heaters: {
                available_heaters: ['extruder'],
                available_sensors: ['extruder', 'temperature_sensor mcu', 'temperature_fan fan'],
                available_monitors: ['tmc2240 stepper_x'],
            },
            configfile: { settings: { 'temperature_sensor mcu': { sensor_type: 'temperature_mcu' } } },
            ...overrides.printer,
        },
        gui: { view: { tempchart: { datasetSettings: {}, ...overrides.tempchart } } },
    }) as unknown as RootState

describe('printer/tempHistory/getters', () => {
    describe('series', () => {
        const state = stateWithSeries('extruder-temperature', 'extruder-target', 'extruder1-temperature')

        it('finds a serie and returns null for unknown series', () => {
            const resolved = createGetters(state)
            const getSerie = resolved.getSerie as (name: string) => unknown

            expect(getSerie('extruder-target')).toBe(state.series[1])
            expect(getSerie('unknown')).toBeNull()
        })

        it('returns the dataset color of an object', () => {
            const getDatasetColor = createGetters(state).getDatasetColor as (name: string) => string | null

            expect(getDatasetColor('extruder')).toBe('#ff0000')
            expect(getDatasetColor('unknown')).toBeNull()
        })

        it('returns the dataset types of an object', () => {
            const getSerieNames = createGetters(state).getSerieNames as (name: string) => string[]

            expect(getSerieNames('extruder')).toEqual(['temperature', 'target'])
        })
    })

    describe('averages', () => {
        beforeEach(() => {
            vi.useFakeTimers()
            vi.setSystemTime(new Date(2024, 0, 1, 12, 0, 0))
        })

        afterEach(() => {
            vi.useRealTimers()
        })

        const state: PrinterTempHistoryState = {
            ...getDefaultState(),
            source: [],
        }

        it('averages the values of the last minute and ignores null values', () => {
            state.source = [
                sourceEntry(120, { 'extruder-temperature': 0, 'extruder-power': 0 }),
                sourceEntry(2, { 'extruder-temperature': 200, 'extruder-power': 0.5 }),
                sourceEntry(1, { 'extruder-temperature': 210, 'extruder-power': null }),
            ]
            const resolved = createGetters(state)

            expect((resolved.getAverage as (n: string, t: string) => number)('extruder', 'temperature')).toBe(205)
            expect((resolved.getAveragePower as (n: string) => number)('extruder')).toBe(50)
            expect((resolved.getAverageSpeed as (n: string) => number)('extruder')).toBe(0)
        })
    })

    describe('selectedLegends', () => {
        const state = stateWithSeries(
            'extruder-temperature',
            'extruder-target',
            'extruder-power',
            'temperature_sensor mcu-temperature',
            'tmc2240 stepper_x-temperature'
        )

        it('shows all series except percent series by default', () => {
            const resolved = createGetters(state, rootState())

            expect(resolved.selectedLegends).toEqual({
                'extruder-temperature': true,
                'extruder-target': true,
                'extruder-power': false,
                'temperature_sensor mcu-temperature': true,
                'tmc2240 stepper_x-temperature': true,
            })
            expect(resolved.isPwmAxisVisible).toBe(false)
        })

        it('uses the stored settings of existing series', () => {
            const resolved = createGetters(
                state,
                rootState({
                    tempchart: {
                        datasetSettings: {
                            extruder: { target: false, power: true, speed: true, color: '#000000' },
                            removed_sensor: { temperature: false },
                        },
                    },
                })
            )
            const selected = resolved.selectedLegends as Record<string, boolean>

            expect(selected['extruder-target']).toBe(false)
            expect(selected['extruder-power']).toBe(true)
            expect(Object.keys(selected)).not.toContain('extruder-speed')
            expect(Object.keys(selected)).not.toContain('removed_sensor-temperature')
            expect(resolved.isPwmAxisVisible).toBe(true)
        })

        it('hides MCU/host sensors and monitors when enabled', () => {
            const resolved = createGetters(
                state,
                rootState({ tempchart: { hideMcuHostSensors: true, hideMonitors: true } })
            )
            const selected = resolved.selectedLegends as Record<string, boolean>

            expect(resolved.hostMcuSensors).toEqual(['temperature_sensor mcu'])
            expect(selected['temperature_sensor mcu-temperature']).toBe(false)
            expect(selected['tmc2240 stepper_x-temperature']).toBe(false)
            expect(selected['extruder-temperature']).toBe(true)
        })
    })

    it('reads the temperature store size from the Moonraker config', () => {
        const getConfigValue = vi.fn((_section: string, _attribute: string, fallback: number) => fallback)
        const resolved = createGetters(getDefaultState(), {} as RootState, { 'server/getConfigValue': getConfigValue })

        expect(resolved.temperatureStoreSize).toBe(1200)
        expect(getConfigValue).toHaveBeenCalledWith('data_store', 'temperature_store_size', 1200)
    })
})
