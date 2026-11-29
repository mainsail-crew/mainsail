import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import Vue from 'vue'
import Vuex, { Store } from 'vuex'
import { getDefaultState, tempHistory } from '@/store/printer/tempHistory'
import type { PrinterTempHistoryState } from '@/store/printer/tempHistory/types'
import type { TemperatureStore } from '@/types/moonraker/ServerRPC'
import type { RootState } from '@/store/types'
import { colorArray, colorHeaterBed } from '@/store/variables'

Vue.use(Vuex)

const STORE_SIZE = 4

let temperatureStore: TemperatureStore
let storedColors: Record<string, string>
let printer: Record<string, unknown>

const emitAndWait = vi.fn<(method: string, params?: Record<string, unknown>) => Promise<unknown>>(async (method) => {
    if (method !== 'server.temperature_store') throw { code: -32601, message: `Method not found: ${method}` }

    return temperatureStore
})
const windowStub = { console: { error: vi.fn(), debug: vi.fn() } }

const createStore = () =>
    new Store({
        state: () => ({ printer }) as unknown as RootState,
        getters: {
            'printer/getAvailableHeaters': () => ['extruder', 'heater_bed'],
            'printer/getAvailableSensors': () => [
                'extruder',
                'heater_bed',
                'temperature_fan fan',
                'temperature_sensor _hidden',
            ],
            'printer/getAvailableMonitors': () => ['tmc2240 stepper_x'],
            'gui/getDatasetValue': () => (payload: { name: string }) => storedColors[payload.name] ?? false,
            'server/getConfigValue': () => () => STORE_SIZE,
        },
        modules: {
            tempHistory: { ...tempHistory, state: getDefaultState() },
        },
    })

const historyState = (store: Store<unknown>) => (store.state as { tempHistory: PrinterTempHistoryState }).tempHistory

describe('printer/tempHistory/actions', () => {
    beforeEach(() => {
        vi.useFakeTimers()
        vi.setSystemTime(new Date(2024, 0, 1, 12, 0, 0, 500))
        emitAndWait.mockClear()
        windowStub.console.error.mockClear()
        Vue.$socket = { emitAndWait } as unknown as typeof Vue.$socket
        vi.stubGlobal('window', windowStub)

        storedColors = {}
        printer = {
            extruder: { temperature: 210.04, target: 210, power: 0.51234 },
            heater_bed: { temperature: 60, target: 60, power: null },
            'temperature_fan fan': { temperature: 40, target: 45, speed: 0.25 },
            'temperature_sensor _hidden': { temperature: 30 },
            'tmc2240 stepper_x': { temperature: null },
        }
        temperatureStore = {
            // shorter than the store size
            extruder: { temperatures: [200, 205], targets: [210, 210], powers: [1, 0.5] },
            // longer than the store size
            heater_bed: { temperatures: [1, 2, 3, 4, 5, 6], targets: [0, 0, 0, 0, 60, 60], powers: [0, 0, 0, 0, 1, 1] },
            'temperature_sensor _hidden': { temperatures: [30, 30, 30, 30] },
            'temperature_sensor removed': { temperatures: [20, 20, 20, 20] },
        }
    })

    afterEach(() => {
        vi.useRealTimers()
        vi.unstubAllGlobals()
    })

    describe('init', () => {
        it('requests the temperature store including monitors', async () => {
            await createStore().dispatch('tempHistory/init')

            expect(emitAndWait).toHaveBeenCalledWith('server.temperature_store', { include_monitors: true })
        })

        it('aligns all histories to the store size and ends them with the latest value', async () => {
            const store = createStore()

            await store.dispatch('tempHistory/init')

            const source = historyState(store).source
            expect(source).toHaveLength(STORE_SIZE)
            expect(source.map((entry) => entry['extruder-temperature'])).toEqual([null, null, 200, 205])
            expect(source.map((entry) => entry['heater_bed-temperature'])).toEqual([3, 4, 5, 6])
            expect(source[STORE_SIZE - 1].date.getTime()).toBe(Date.now() - 1000)
            expect(source[0].date.getTime()).toBe(Date.now() - STORE_SIZE * 1000)
        })

        it('adds missing objects and drops hidden and removed objects', async () => {
            const store = createStore()

            await store.dispatch('tempHistory/init')

            const keys = Object.keys(historyState(store).source[0])
            expect(keys).toEqual(
                expect.arrayContaining([
                    'temperature_fan fan-temperature',
                    'temperature_fan fan-target',
                    'temperature_fan fan-speed',
                    'tmc2240 stepper_x-temperature',
                ])
            )
            expect(keys.some((key) => key.includes('_hidden') || key.includes('removed'))).toBe(false)
            expect(historyState(store).source[0]['temperature_fan fan-speed']).toBeNull()
        })

        it('builds the series with stored and default colors', async () => {
            storedColors = { extruder: '#123456' }
            const store = createStore()

            await store.dispatch('tempHistory/init')

            const series = historyState(store).series
            expect(series.map((serie) => serie.name)).toEqual([
                'extruder-temperature',
                'extruder-target',
                'extruder-power',
                'heater_bed-temperature',
                'heater_bed-target',
                'heater_bed-power',
                'temperature_fan fan-temperature',
                'temperature_fan fan-target',
                'temperature_fan fan-speed',
                'tmc2240 stepper_x-temperature',
            ])
            expect(series.map((serie) => serie.id)).toEqual(series.map((_, index) => index + 1))
            expect(series[0].color).toBe('#123456')
            expect(series[3].color).toBe(colorHeaterBed)
            expect(series[6].color).toBe(colorArray[0])
            expect(series[9].color).toBe(colorArray[1])
        })

        it('styles target and percent series', async () => {
            const store = createStore()

            await store.dispatch('tempHistory/init')

            const [temperature, target, power] = historyState(store).series
            expect(temperature.areaStyle).toBeUndefined()
            expect(target.lineStyle.width).toBe(0)
            expect(target.areaStyle).toEqual({ color: temperature.color, opacity: 0.1 })
            expect(power.yAxisIndex).toBe(1)
            expect(power.lineStyle.type).toBe('dotted')
            expect(temperature.lineStyle.type).toBeUndefined()
        })

        it('updates the source every second', async () => {
            const store = createStore()
            await store.dispatch('tempHistory/init')

            vi.advanceTimersByTime(1000)

            const source = historyState(store).source
            expect(source).toHaveLength(STORE_SIZE)
            expect(source[STORE_SIZE - 1]['extruder-temperature']).toBe(210)
        })

        it('replaces the update interval on a re-init', async () => {
            const store = createStore()
            await store.dispatch('tempHistory/init')
            const firstInterval = historyState(store).updateSourceInterval

            await store.dispatch('tempHistory/init')

            expect(historyState(store).updateSourceInterval).not.toBe(firstInterval)
            expect(vi.getTimerCount()).toBe(1)
        })

        it('skips calls while a request is pending', async () => {
            const store = createStore()

            const first = store.dispatch('tempHistory/init')
            await store.dispatch('tempHistory/init')
            await first

            expect(emitAndWait).toHaveBeenCalledTimes(1)
            expect(historyState(store).pendingRequestId).toBeNull()
            expect(historyState(store).series).not.toHaveLength(0)

            await store.dispatch('tempHistory/init')
            expect(emitAndWait).toHaveBeenCalledTimes(2)
        })

        it('allows a new request after a failed one', async () => {
            const store = createStore()
            emitAndWait.mockRejectedValueOnce(new Error('timeout'))

            await store.dispatch('tempHistory/init')
            expect(historyState(store).pendingRequestId).toBeNull()

            await store.dispatch('tempHistory/init')
            expect(emitAndWait).toHaveBeenCalledTimes(2)
            expect(historyState(store).series).not.toHaveLength(0)
        })

        it('discards a response that arrives after a reset', async () => {
            const store = createStore()
            let resolveOutdated: (value: TemperatureStore) => void = () => {}
            emitAndWait.mockImplementationOnce(() => new Promise((resolve) => (resolveOutdated = resolve)))

            const outdated = store.dispatch('tempHistory/init')
            await store.dispatch('tempHistory/reset')
            temperatureStore = { extruder: { temperatures: [1, 2, 3, 4] } }
            await store.dispatch('tempHistory/init')
            resolveOutdated({ heater_bed: { temperatures: [9, 9, 9, 9] } })
            await outdated

            const source = historyState(store).source
            expect(source.map((entry) => entry['extruder-temperature'])).toEqual([1, 2, 3, 4])
            expect(source.map((entry) => entry['heater_bed-temperature'])).toEqual([null, null, null, null])
            expect(vi.getTimerCount()).toBe(1)
        })

        it('ignores the error of an outdated request', async () => {
            const store = createStore()
            let rejectOutdated: (error: Error) => void = () => {}
            emitAndWait.mockImplementationOnce(() => new Promise((_, reject) => (rejectOutdated = reject)))

            const outdated = store.dispatch('tempHistory/init')
            await store.dispatch('tempHistory/reset')
            emitAndWait.mockImplementationOnce(() => new Promise(() => {}))
            store.dispatch('tempHistory/init')
            const pendingRequestId = historyState(store).pendingRequestId
            rejectOutdated(new Error('closed'))
            await outdated

            expect(historyState(store).pendingRequestId).toBe(pendingRequestId)
            expect(windowStub.console.error).not.toHaveBeenCalled()
        })

        it('logs errors and keeps the state', async () => {
            const store = createStore()
            await store.dispatch('tempHistory/init')
            const { source, series } = historyState(store)
            emitAndWait.mockRejectedValueOnce(new Error('timeout'))

            await expect(store.dispatch('tempHistory/init')).resolves.toBeUndefined()

            expect(windowStub.console.error).toHaveBeenCalled()
            expect(historyState(store).source).toBe(source)
            expect(historyState(store).series).toBe(series)
        })
    })

    describe('reset', () => {
        it('clears the update interval and the state', async () => {
            const store = createStore()
            await store.dispatch('tempHistory/init')

            await store.dispatch('tempHistory/reset')

            expect(vi.getTimerCount()).toBe(0)
            expect(historyState(store)).toEqual(getDefaultState())
        })
    })

    describe('updateSource', () => {
        it('adds the rounded values of all visible objects', async () => {
            const store = createStore()

            await store.dispatch('tempHistory/updateSource')

            expect(historyState(store).source).toEqual([
                {
                    date: new Date(),
                    'extruder-temperature': 210,
                    'extruder-target': 210,
                    'extruder-power': 0.512,
                    'heater_bed-temperature': 60,
                    'heater_bed-target': 60,
                    'heater_bed-power': null,
                    'temperature_fan fan-temperature': 40,
                    'temperature_fan fan-target': 45,
                    'temperature_fan fan-speed': 0.25,
                    'tmc2240 stepper_x-temperature': null,
                },
            ])
        })

        it('skips a second update within the same second', async () => {
            const store = createStore()

            await store.dispatch('tempHistory/updateSource')
            vi.advanceTimersByTime(400)
            await store.dispatch('tempHistory/updateSource')
            vi.advanceTimersByTime(200)
            await store.dispatch('tempHistory/updateSource')

            expect(historyState(store).source).toHaveLength(2)
        })
    })

    describe('setColor', () => {
        it('changes the color of all series of an object', async () => {
            const store = createStore()
            await store.dispatch('tempHistory/init')

            await store.dispatch('tempHistory/setColor', { name: 'extruder', color: '#abcdef' })

            const colors = historyState(store).series.map((serie) => serie.color)
            expect(colors.slice(0, 3)).toEqual(['#abcdef', '#abcdef', '#abcdef'])
            expect(colors[3]).toBe(colorHeaterBed)
        })
    })
})
