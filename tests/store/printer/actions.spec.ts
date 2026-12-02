import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import Vue from 'vue'
import Vuex, { Store } from 'vuex'
import { getDefaultState, printer } from '@/store/printer'
import type { PrinterState } from '@/store/printer/types'
import type { PrinterInfo } from '@/types/moonraker/PrinterRPC'

Vue.use(Vuex)

type Responder = (params: Record<string, unknown>) => unknown

const printerInfo = (overrides: Partial<PrinterInfo> = {}): PrinterInfo => ({
    state: 'ready',
    state_message: 'Printer is ready',
    hostname: 'voron',
    klipper_path: '/home/pi/klipper',
    python_path: '/home/pi/klippy-env/bin/python',
    process_id: 1,
    user_id: 1000,
    group_id: 1000,
    log_file: '/home/pi/printer_data/logs/klippy.log',
    config_file: '/home/pi/printer_data/config/printer.cfg',
    software_version: 'v0.12.0-1-gabcdef',
    cpu_info: '4 core ARMv7',
    ...overrides,
})

let responders: Record<string, Responder>
const emitAndWait = vi.fn(async (method: string, params: Record<string, unknown> = {}) => {
    const responder = responders[method]
    if (!responder) throw { code: -32601, message: `Method not found: ${method}` }

    return responder(params)
})
const windowStub = { console: { error: vi.fn(), debug: vi.fn() } }
const tempHistoryInit = vi.fn()
const tempHistoryReset = vi.fn()
const addEvent = vi.fn()
const updateGcodeviewerCache = vi.fn()
let subscribeResponse: Responder
/** Klippy state at the time the subscription response arrived */
let klippyStateOnSubscribe: string | null

const createStore = () => {
    const store = new Store({
        modules: {
            printer: {
                ...printer,
                state: getDefaultState(),
                modules: {
                    tempHistory: {
                        namespaced: true,
                        state: () => ({}),
                        actions: { init: tempHistoryInit, reset: tempHistoryReset },
                    },
                },
            },
            server: {
                namespaced: true,
                state: () => ({ klippy_state: 'startup', klippy_message: '' }),
                mutations: {
                    setKlippyState: (state, value: string) => (state.klippy_state = value),
                    setKlippyMessage: (state, value: string) => (state.klippy_message = value),
                },
                actions: { addEvent: (_, payload) => addEvent(payload) },
            },
            socket: {
                namespaced: true,
                mutations: { clearLoadings: () => undefined },
            },
            gui: {
                namespaced: true,
                actions: { updateGcodeviewerCache: (_, payload) => updateGcodeviewerCache(payload) },
            },
        },
    })

    responders['printer.objects.subscribe'] = (params) => {
        klippyStateOnSubscribe = serverState(store).klippy_state
        return subscribeResponse(params)
    }

    return store
}

const printerState = (store: Store<unknown>) => (store.state as { printer: PrinterState }).printer
const serverState = (store: Store<unknown>) =>
    (store.state as { server: { klippy_state: string; klippy_message: string } }).server

describe('printer/actions', () => {
    beforeEach(() => {
        vi.useFakeTimers()
        emitAndWait.mockClear()
        windowStub.console.error.mockClear()
        tempHistoryInit.mockClear()
        tempHistoryReset.mockClear()
        addEvent.mockClear()
        updateGcodeviewerCache.mockClear()
        klippyStateOnSubscribe = null
        Vue.$socket = { emitAndWait } as unknown as typeof Vue.$socket
        vi.stubGlobal('window', windowStub)

        responders = {
            'printer.info': () => printerInfo(),
            'printer.objects.list': () => ({
                objects: ['toolhead', 'extruder', 'extruder_stepper belt', 'menu', 'screws_tilt_adjust', 'configfile'],
            }),
            'printer.objects.query': (params) => ({
                eventtime: 2,
                status: Object.fromEntries(
                    Object.keys(params.objects as Record<string, unknown>).map((name) => [name, { can_extrude: true }])
                ),
            }),
        }
        subscribeResponse = () => ({
            eventtime: 1,
            status: {
                toolhead: { extruder: 'extruder', axis_maximum: [250, 250, 200, 0], axis_minimum: [0, 0, -5, 0] },
                extruder: { temperature: 21, can_extrude: false },
                screws_tilt_adjust: { error: true, results: { screw1: { z: 1 } }, max_deviation: null },
                configfile: { settings: { printer: { kinematics: 'corexy' } } },
            },
        })
    })

    afterEach(() => {
        vi.useRealTimers()
        vi.unstubAllGlobals()
    })

    describe('init', () => {
        it('stores the printer info and subscribes to all objects except the blocklisted ones', async () => {
            const store = createStore()

            await store.dispatch('printer/init')

            expect(emitAndWait).toHaveBeenCalledWith('printer.objects.subscribe', {
                objects: {
                    toolhead: null,
                    extruder: null,
                    'extruder_stepper belt': null,
                    screws_tilt_adjust: null,
                    configfile: null,
                },
            })
            const state = printerState(store)
            expect(state.hostname).toBe('voron')
            expect(state.software_version).toBe('v0.12.0-1-gabcdef')
            expect(state.cpu_info).toBe('4 core ARMv7')
            expect(state.app_name).toBeNull()
            expect(state.extruder).toEqual({ temperature: 21, can_extrude: false })
            expect(tempHistoryInit).toHaveBeenCalledTimes(1)
        })

        it('stores the app name of Klipper forks', async () => {
            responders['printer.info'] = () => printerInfo({ app: 'Kalico' })
            const store = createStore()

            await store.dispatch('printer/init')

            expect(printerState(store).app_name).toBe('Kalico')
        })

        it('sets the Klippy state only after the printer objects are loaded', async () => {
            const store = createStore()

            await store.dispatch('printer/init')

            expect(klippyStateOnSubscribe).toBe('startup')
            expect(serverState(store)).toEqual({ klippy_state: 'ready', klippy_message: 'Printer is ready' })
        })

        it('removes the objects of the previous Klippy session', async () => {
            const store = createStore()
            store.commit('printer/setStatus', { 'gcode_macro OLD': { value: 1 } })

            await store.dispatch('printer/init')

            expect(printerState(store)).not.toHaveProperty('gcode_macro OLD')
            expect(tempHistoryReset).toHaveBeenCalled()
        })

        it('clears the results of a previous screws tilt calculation', async () => {
            const store = createStore()

            await store.dispatch('printer/init')

            expect(printerState(store).screws_tilt_adjust).toEqual({ error: false, results: {}, max_deviation: null })
        })

        it('caches the kinematics and axis limits for the G-Code viewer', async () => {
            const store = createStore()

            await store.dispatch('printer/init')

            expect(updateGcodeviewerCache).toHaveBeenCalledWith({
                kinematics: 'corexy',
                axis_maximum: [250, 250, 200, 0],
                axis_minimum: [0, 0, -5, 0],
            })
        })

        it('refreshes can_extrude of all extruders after the subscription', async () => {
            const store = createStore()

            await store.dispatch('printer/init')
            await vi.runAllTimersAsync()

            expect(emitAndWait).toHaveBeenCalledWith('printer.objects.query', {
                objects: { extruder: ['can_extrude'] },
            })
            expect(printerState(store).extruder?.can_extrude).toBe(true)
        })

        it('shares one run between concurrent calls', async () => {
            const store = createStore()

            await Promise.all([store.dispatch('printer/init'), store.dispatch('printer/init')])

            expect(emitAndWait.mock.calls.filter(([method]) => method === 'printer.info')).toHaveLength(1)
        })

        it('resubscribes after disconnect without letting the old init finish the new session', async () => {
            let finishOldHistory!: () => void
            let finishNewHistory!: () => void
            tempHistoryInit
                .mockImplementationOnce(() => new Promise<void>((resolve) => (finishOldHistory = resolve)))
                .mockImplementationOnce(() => new Promise<void>((resolve) => (finishNewHistory = resolve)))
            const store = createStore()
            const oldInit = store.dispatch('printer/init')
            await vi.advanceTimersByTimeAsync(0)

            await store.dispatch('printer/invalidateInit')
            const newInit = store.dispatch('printer/init')
            await vi.advanceTimersByTimeAsync(0)
            expect(tempHistoryInit).toHaveBeenCalledTimes(2)
            expect(emitAndWait.mock.calls.filter(([method]) => method === 'printer.objects.subscribe')).toHaveLength(2)

            finishOldHistory()
            await oldInit
            expect(serverState(store).klippy_state).toBe('startup')
            expect(emitAndWait).not.toHaveBeenCalledWith('printer.info')

            // Finishing the obsolete run must not clear the new run shared with polling.
            const concurrentInit = store.dispatch('printer/init')
            finishNewHistory()
            await Promise.all([newInit, concurrentInit])
            await vi.advanceTimersByTimeAsync(200)
            expect(tempHistoryInit).toHaveBeenCalledTimes(2)
            expect(emitAndWait.mock.calls.filter(([method]) => method === 'printer.objects.query')).toHaveLength(1)
            expect(serverState(store).klippy_state).toBe('ready')
        })

        it('ignores a printer.info response from a previous session', async () => {
            let finishOldInfo!: (info: PrinterInfo) => void
            responders['printer.info'] = () => new Promise<PrinterInfo>((resolve) => (finishOldInfo = resolve))
            const store = createStore()
            const oldInit = store.dispatch('printer/init')
            await vi.advanceTimersByTimeAsync(0)

            await store.dispatch('printer/invalidateInit')
            responders['printer.info'] = () => printerInfo({ hostname: 'new-printer' })
            await store.dispatch('printer/init')
            finishOldInfo(printerInfo({ state: 'shutdown' }))
            await oldInit

            expect(printerState(store).hostname).toBe('new-printer')
            expect(serverState(store).klippy_state).toBe('ready')
        })

        it('starts a new run after the previous one has finished', async () => {
            const store = createStore()

            await store.dispatch('printer/init')
            await store.dispatch('printer/init')

            expect(emitAndWait.mock.calls.filter(([method]) => method === 'printer.info')).toHaveLength(2)
        })

        it("doesn't overwrite a Klippy shutdown during the subscription with an outdated state", async () => {
            const store = createStore()
            subscribeResponse = () => {
                store.commit('server/setKlippyState', 'shutdown')
                store.commit('server/setKlippyMessage', 'Shutdown...')
                responders['printer.info'] = () => printerInfo({ state: 'shutdown', state_message: 'ADC out of range' })

                return { eventtime: 1, status: {} }
            }

            await store.dispatch('printer/init')

            expect(serverState(store)).toEqual({ klippy_state: 'shutdown', klippy_message: 'ADC out of range' })
        })

        it('rejects without changing the Klippy state, if the printer info request fails', async () => {
            const error = { code: 503, message: 'Klippy Disconnected' }
            responders['printer.info'] = () => {
                throw error
            }
            const store = createStore()

            await expect(store.dispatch('printer/init')).rejects.toBe(error)

            expect(serverState(store).klippy_state).toBe('startup')
        })

        it('rejects without changing the Klippy state, if the subscription fails', async () => {
            const error = { code: 400, message: 'Subscription failed' }
            subscribeResponse = () => {
                throw error
            }
            const store = createStore()

            await expect(store.dispatch('printer/init')).rejects.toBe(error)

            expect(serverState(store).klippy_state).toBe('startup')
            expect(emitAndWait).not.toHaveBeenCalledWith('printer.info')
        })

        it('starts a new run after a failed one', async () => {
            subscribeResponse = () => {
                throw { code: 503, message: 'Klippy Disconnected' }
            }
            const store = createStore()
            await expect(store.dispatch('printer/init')).rejects.toMatchObject({ code: 503 })

            subscribeResponse = () => ({ eventtime: 1, status: {} })
            await store.dispatch('printer/init')

            expect(serverState(store).klippy_state).toBe('ready')
        })
    })

    describe('notifyStatusUpdate', () => {
        it('merges the changed attributes into the printer objects', async () => {
            const store = createStore()
            store.commit('printer/setStatus', { toolhead: { extruder: 'extruder', position: [0, 0, 0, 0] } })

            await store.dispatch('printer/notifyStatusUpdate', {
                toolhead: { position: [1, 2, 3, 0] },
                fan: { speed: 0.5 },
            })

            expect(printerState(store).toolhead).toEqual({ extruder: 'extruder', position: [1, 2, 3, 0] })
            expect(printerState(store).fan).toEqual({ speed: 0.5 })
            expect(updateGcodeviewerCache).not.toHaveBeenCalled()
        })
    })

    describe('initGcodes', () => {
        it('stores the G-Code commands', async () => {
            responders['printer.objects.query'] = () => ({
                eventtime: 1,
                status: { gcode: { commands: { G28: { help: 'Home' } } } },
            })
            const store = createStore()

            await store.dispatch('printer/initGcodes')

            expect(emitAndWait).toHaveBeenCalledWith('printer.objects.query', { objects: { gcode: ['commands'] } })
            expect(printerState(store).gcode).toEqual({ commands: { G28: { help: 'Home' } } })
        })

        it('logs errors', async () => {
            responders['printer.objects.query'] = () => {
                throw { code: 503, message: 'Klippy Disconnected' }
            }

            await expect(createStore().dispatch('printer/initGcodes')).resolves.toBeUndefined()

            expect(windowStub.console.error).toHaveBeenCalled()
        })
    })

    describe('queryEndstops', () => {
        it('stores the endstop states', async () => {
            responders['printer.query_endstops.status'] = () => ({ x: 'TRIGGERED', y: 'open' })
            const store = createStore()

            await store.dispatch('printer/queryEndstops')

            expect(emitAndWait).toHaveBeenCalledWith('printer.query_endstops.status', undefined, {
                loading: 'queryEndstops',
            })
            expect(printerState(store).endstops).toEqual({ x: 'TRIGGERED', y: 'open' })
        })

        it('propagates errors', async () => {
            await expect(createStore().dispatch('printer/queryEndstops')).rejects.toMatchObject({ code: -32601 })
        })
    })

    describe('sendGcode', () => {
        beforeEach(() => {
            responders['printer.gcode.script'] = () => 'ok'
            responders['printer.emergency_stop'] = () => 'ok'
        })

        it('adds the command to the console and sends it', async () => {
            await createStore().dispatch('printer/sendGcode', 'G28')

            expect(addEvent).toHaveBeenCalledWith({ message: 'G28', type: 'command' })
            expect(emitAndWait).toHaveBeenCalledWith('printer.gcode.script', { script: 'G28' })
        })

        it('sends an emergency stop for M112', async () => {
            await createStore().dispatch('printer/sendGcode', ' m112 ')

            expect(emitAndWait).toHaveBeenCalledWith('printer.emergency_stop')
            expect(emitAndWait).not.toHaveBeenCalledWith('printer.gcode.script', expect.anything())
        })

        it('only logs errors', async () => {
            const error = { code: 400, message: 'Unknown command:"FOO"' }
            responders['printer.gcode.script'] = () => {
                throw error
            }

            await expect(createStore().dispatch('printer/sendGcode', 'FOO')).resolves.toBeUndefined()
            expect(windowStub.console.error).toHaveBeenCalledWith(
                '[Printer]',
                'Failed to send the G-Code',
                'FOO',
                error
            )
        })
    })

    it('clears the screws tilt adjust results', async () => {
        const store = createStore()
        store.commit('printer/setStatus', { screws_tilt_adjust: { error: true, results: { screw1: {} } } })

        await store.dispatch('printer/clearScrewsTiltAdjust')

        expect(printerState(store).screws_tilt_adjust).toEqual({ error: false, results: {} })
    })
})
