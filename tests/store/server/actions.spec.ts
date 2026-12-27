import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import Vue from 'vue'
import Vuex, { Store } from 'vuex'
import { actions } from '@/store/server/actions'
import { mutations } from '@/store/server/mutations'
import type { ServerState } from '@/store/server/types'
import { WebSocketClosedError, WebSocketTimeoutError } from '@/plugins/jsonRpcSocket'

vi.mock('@/plugins/i18n', () => ({ default: { t: (key: string) => key } }))
vi.mock('@/plugins/router', () => ({ default: {} }))

Vue.use(Vuex)

type Responder = () => unknown

let responders: Record<string, Responder>
const request = vi.fn(async (method: string) => {
    const responder = responders[method]
    if (!responder) throw { code: -32601, message: `Method not found: ${method}` }

    return responder()
})
const windowStub = {
    console: { error: vi.fn(), debug: vi.fn() },
    setTimeout: (handler: () => void, timeout: number) => setTimeout(handler, timeout),
}
const invalidateInit = vi.fn()
const setInitializationError = vi.fn()
const requireLogin = vi.fn()
/** Fake of printer/init, it gets the store to set the Klippy state like the real action */
let printerInit: (store: Store<unknown>) => void

const createStore = (progress = vi.fn()) => {
    const store: Store<unknown> = new Store({
        modules: {
            server: {
                namespaced: true,
                state: () => ({ klippy_connected: false, klippy_state: '', klippy_message: '' }) as ServerState,
                actions,
                mutations,
            },
            printer: {
                namespaced: true,
                state: () => ({ gcode: { commands: { G28: {} } } }),
                actions: { init: () => printerInit(store), invalidateInit },
            },
            socket: {
                namespaced: true,
                state: () => ({ isConnected: true }),
                mutations: { setDisconnected: (state) => (state.isConnected = false) },
                actions: {
                    setInitializationStep: () => undefined,
                    setInitializationStepComponent: () => undefined,
                    setInitializationProgress: (_, value) => progress(value),
                    setInitializationError: (_, message: string) => setInitializationError(message),
                    requireLogin: () => requireLogin(),
                },
            },
        },
    })

    return store
}

const serverState = (store: Store<unknown>) => (store.state as { server: ServerState }).server
const setKlippyReady = (store: Store<unknown>) => {
    store.commit('server/setKlippyState', 'ready')
    store.commit('server/setKlippyMessage', 'Printer is ready')
}

describe('server/actions', () => {
    beforeEach(() => {
        vi.useFakeTimers()
        request.mockClear()
        invalidateInit.mockClear()
        windowStub.console.error.mockClear()
        setInitializationError.mockClear()
        requireLogin.mockClear()
        Vue.$socket = { request } as unknown as typeof Vue.$socket
        vi.stubGlobal('window', windowStub)

        responders = {
            'server.info': () => ({ klippy_connected: true, klippy_state: 'ready' }),
            'printer.info': () => ({ state: 'ready', state_message: 'Printer is ready' }),
        }
        printerInit = setKlippyReady
    })

    afterEach(async () => {
        // the polling is module state, so it has to be stopped between the tests
        await createStore().dispatch('server/stopKlippyPolling')
        vi.useRealTimers()
        vi.unstubAllGlobals()
    })

    describe('init', () => {
        it('loads independent RPCs together but waits for dependencies before starting Klippy', async () => {
            const progress = vi.fn()
            const store = createStore(progress)
            const filesInit = vi.fn()
            const guiInit = vi.fn()
            const klippyInit = vi.fn()
            let finishConfig!: (config: unknown) => void
            let finishPower!: () => void
            const powerInit = vi.fn(() => new Promise<void>((resolve) => (finishPower = resolve)))
            const queueInit = vi.fn()

            store.registerModule('files', { namespaced: true, actions: { init: filesInit } })
            store.registerModule('gui', {
                namespaced: true,
                actions: { init: guiInit },
                getters: { 'console/getConsolefilterRules': () => [] },
            })
            store.registerModule(['server', 'power'], { namespaced: true, actions: { init: powerInit } })
            store.registerModule(['server', 'jobQueue'], { namespaced: true, actions: { init: queueInit } })
            printerInit = klippyInit
            Object.assign(responders, {
                'server.connection.identify': () => ({ connection_id: 17 }),
                'server.info': () => ({
                    klippy_connected: true,
                    components: ['power', 'unknown', 'job_queue'],
                    registered_directories: ['config'],
                }),
                'server.config': () => new Promise((resolve) => (finishConfig = resolve)),
                'machine.system_info': () => ({ system_info: {} }),
                'machine.proc_stats': () => ({ moonraker_stats: [], throttled_state: null, system_uptime: 0 }),
                'server.database.list': () => ({ namespaces: ['mainsail'] }),
                'server.gcode_store': () => ({ gcode_store: [] }),
            })

            const init = store.dispatch('server/init')
            await vi.advanceTimersByTimeAsync(0)
            expect(request.mock.calls[0][0]).toBe('server.connection.identify')
            expect(request).toHaveBeenCalledTimes(6)
            expect(filesInit).not.toHaveBeenCalled()

            finishConfig({ config: {}, orig: {}, files: [] })
            await vi.advanceTimersByTimeAsync(0)
            expect(filesInit).toHaveBeenCalledWith(expect.anything(), ['config'])
            expect(filesInit).toHaveBeenCalledBefore(guiInit)
            expect(guiInit).toHaveBeenCalledBefore(powerInit)
            expect(queueInit).toHaveBeenCalledOnce()
            expect(progress).toHaveBeenLastCalledWith(50)
            expect(klippyInit).not.toHaveBeenCalled()

            finishPower()
            await init
            expect(progress).toHaveBeenCalledWith(100)
            expect(klippyInit).toHaveBeenCalledOnce()
            expect(serverState(store)).toMatchObject({ connection_id: 17, dbNamespaces: ['mainsail'] })
        })

        it('stops at identification and asks for a login if the connection is unauthorized', async () => {
            responders['server.connection.identify'] = () => {
                throw { code: 401, message: 'Unauthorized' }
            }
            const store = createStore()
            await store.dispatch('server/init')
            expect(request).toHaveBeenCalledTimes(1)
            expect(requireLogin).toHaveBeenCalledOnce()
            expect(setInitializationError).not.toHaveBeenCalled()
        })
    })

    it('applies partial proc stats notifications without dropping the previous CPU sample', async () => {
        const store = createStore()
        await store.dispatch('server/notifyProcStatUpdate', { cpu_temp: 42, system_cpu_usage: { cpu: 15 } })
        await store.dispatch('server/notifyProcStatUpdate', { cpu_temp: null })
        expect(serverState(store)).toMatchObject({ cpu_temp: null, system_cpu_usage: { cpu: 15 } })
    })

    describe('checkAndUpdateKlippyState', () => {
        it('returns true after the printer init, if Klippy is ready', async () => {
            const store = createStore()

            await expect(store.dispatch('server/checkAndUpdateKlippyState')).resolves.toBe(true)

            expect(serverState(store).klippy_state).toBe('ready')
        })

        it('returns false without a printer init, if Klippy is not connected', async () => {
            responders['server.info'] = () => ({ klippy_connected: false, klippy_state: 'disconnected' })
            printerInit = vi.fn()
            const store = createStore()

            await expect(store.dispatch('server/checkAndUpdateKlippyState')).resolves.toBe(false)

            expect(serverState(store).klippy_state).toBe('disconnected')
            expect(printerInit).not.toHaveBeenCalled()
        })

        it('returns false without a printer init, if Klippy is not ready', async () => {
            responders['printer.info'] = () => ({ state: 'startup', state_message: 'Printer is not ready' })
            printerInit = vi.fn()
            const store = createStore()

            await expect(store.dispatch('server/checkAndUpdateKlippyState')).resolves.toBe(false)

            expect(serverState(store)).toMatchObject({
                klippy_state: 'startup',
                klippy_message: 'Printer is not ready',
            })
            expect(printerInit).not.toHaveBeenCalled()
        })

        it('returns false, if Klippy was shut down during the printer init', async () => {
            printerInit = (store) => {
                store.commit('server/setKlippyState', 'shutdown')
                store.commit('server/setKlippyMessage', 'ADC out of range')
            }
            const store = createStore()

            await expect(store.dispatch('server/checkAndUpdateKlippyState')).resolves.toBe(false)

            expect(serverState(store).klippy_state).toBe('shutdown')
        })

        it('returns false, if Klippy was disconnected during the printer init', async () => {
            printerInit = () => {
                throw { code: 503, message: 'Klippy Disconnected' }
            }
            const store = createStore()

            await expect(store.dispatch('server/checkAndUpdateKlippyState')).resolves.toBe(false)

            expect(serverState(store).klippy_state).not.toBe('ready')
        })

        it('returns false, if the printer info request times out', async () => {
            responders['server.info'] = () => ({ klippy_connected: true, klippy_state: 'shutdown' })
            responders['printer.info'] = () => {
                throw new WebSocketTimeoutError('printer.info')
            }
            const store = createStore()

            await expect(store.dispatch('server/checkAndUpdateKlippyState')).resolves.toBe(false)

            expect(serverState(store)).toMatchObject({
                klippy_state: 'shutdown',
                klippy_message: 'Klippy not responding',
            })
        })

        it.each([
            { code: 400, message: 'Subscription failed' },
            { code: -32601, message: 'Method not found' },
        ])('propagates other errors of the printer init ($code)', async (error) => {
            printerInit = () => {
                throw error
            }
            const store = createStore()

            await expect(store.dispatch('server/checkAndUpdateKlippyState')).rejects.toBe(error)

            expect(serverState(store).klippy_state).not.toBe('ready')
        })
    })

    describe('notifyKlippyReady', () => {
        it('marks Klippy connected when the ready notification arrives between polls after a disconnect', async () => {
            responders['server.info'] = () => ({ klippy_connected: false, klippy_state: 'disconnected' })
            const store = createStore()
            await store.dispatch('server/notifyKlippyDisconnected')
            await vi.advanceTimersByTimeAsync(0)
            expect(invalidateInit).toHaveBeenCalledOnce()
            expect(serverState(store).klippy_connected).toBe(false)

            await store.dispatch('server/notifyKlippyReady')
            await vi.advanceTimersByTimeAsync(1000)

            expect(serverState(store)).toMatchObject({ klippy_connected: true, klippy_state: 'ready' })
            expect(request).toHaveBeenCalledTimes(1)
        })

        it('stops the polling', async () => {
            responders['printer.info'] = () => ({ state: 'startup', state_message: 'Printer is not ready' })
            const store = createStore()
            await store.dispatch('server/startKlippyPolling')
            request.mockClear()

            await store.dispatch('server/notifyKlippyReady')
            await vi.advanceTimersByTimeAsync(5000)

            expect(request).not.toHaveBeenCalled()
        })

        it('shows a failed printer init in the connection dialog without changing the Klippy state', async () => {
            const error = { code: 400, message: 'Subscription failed' }
            printerInit = () => {
                throw error
            }
            const store = createStore()
            store.commit('server/setKlippyState', 'startup')

            await expect(store.dispatch('server/notifyKlippyReady')).resolves.toBeUndefined()

            expect(serverState(store).klippy_state).toBe('startup')
            expect(setInitializationError).toHaveBeenCalledWith('Subscription failed')
            expect(windowStub.console.error).toHaveBeenCalledWith(
                '[Server]',
                'init failed:',
                'Subscription failed',
                error
            )
        })

        it('polls Klippy until it is ready again, if it was disconnected during the printer init', async () => {
            printerInit = () => {
                throw { code: 503, message: 'Klippy Disconnected' }
            }
            responders['server.info'] = () => ({ klippy_connected: false, klippy_state: 'disconnected' })
            const store = createStore()

            await store.dispatch('server/notifyKlippyReady')
            await vi.advanceTimersByTimeAsync(1000)
            expect(serverState(store).klippy_state).toBe('disconnected')
            expect(setInitializationError).not.toHaveBeenCalled()

            printerInit = setKlippyReady
            responders['server.info'] = () => ({ klippy_connected: true, klippy_state: 'ready' })
            await vi.advanceTimersByTimeAsync(1000)

            expect(serverState(store).klippy_state).toBe('ready')
        })
    })

    describe('startKlippyPolling', () => {
        const serverInfoCalls = () => request.mock.calls.filter(([method]) => method === 'server.info').length

        it('resolves after the first check and ends, if Klippy is ready', async () => {
            const store = createStore()

            await store.dispatch('server/startKlippyPolling')
            expect(serverState(store).klippy_state).toBe('ready')

            await vi.advanceTimersByTimeAsync(5000)
            expect(serverInfoCalls()).toBe(1)
        })

        it('checks the Klippy state every second until Klippy is ready', async () => {
            responders['printer.info'] = () => ({ state: 'startup', state_message: 'Printer is not ready' })
            const store = createStore()

            await store.dispatch('server/startKlippyPolling')
            await vi.advanceTimersByTimeAsync(2000)
            expect(serverInfoCalls()).toBe(3)
            expect(serverState(store).klippy_state).toBe('startup')

            responders['printer.info'] = () => ({ state: 'ready', state_message: 'Printer is ready' })
            await vi.advanceTimersByTimeAsync(1000)
            expect(serverState(store).klippy_state).toBe('ready')

            await vi.advanceTimersByTimeAsync(5000)
            expect(serverInfoCalls()).toBe(4)
        })

        it('keeps polling, if Moonraker has not registered the Klippy endpoints yet', async () => {
            const printerInfo = responders['printer.info']
            delete responders['printer.info']
            const store = createStore()

            await store.dispatch('server/startKlippyPolling')
            await vi.advanceTimersByTimeAsync(1000)
            expect(serverInfoCalls()).toBe(2)
            expect(serverState(store).klippy_state).not.toBe('ready')

            responders['printer.info'] = printerInfo
            await vi.advanceTimersByTimeAsync(1000)

            expect(serverState(store).klippy_state).toBe('ready')
            expect(setInitializationError).not.toHaveBeenCalled()
        })

        it("doesn't start a second polling", async () => {
            responders['printer.info'] = () => ({ state: 'startup', state_message: 'Printer is not ready' })
            const store = createStore()

            await store.dispatch('server/startKlippyPolling')
            await store.dispatch('server/startKlippyPolling')
            await vi.advanceTimersByTimeAsync(1000)

            expect(serverInfoCalls()).toBe(2)
        })

        it('ends, if it is stopped while the Klippy state is checked', async () => {
            let resolveServerInfo: (value: unknown) => void = () => undefined
            responders['server.info'] = () => new Promise((resolve) => (resolveServerInfo = resolve))
            const store = createStore()

            const polling = store.dispatch('server/startKlippyPolling')
            await store.dispatch('server/notifyKlippyReady')
            resolveServerInfo({ klippy_connected: false, klippy_state: 'disconnected' })
            await polling
            await vi.advanceTimersByTimeAsync(5000)

            expect(serverInfoCalls()).toBe(1)
            expect(serverState(store)).toMatchObject({ klippy_connected: true, klippy_state: 'ready' })
        })

        it('shows a failed check in the connection dialog and ends', async () => {
            responders['server.info'] = () => {
                throw { code: 500, message: 'Internal error' }
            }
            const store = createStore()

            await expect(store.dispatch('server/startKlippyPolling')).resolves.toBeUndefined()
            await vi.advanceTimersByTimeAsync(5000)

            expect(setInitializationError).toHaveBeenCalledWith('Internal error')
            expect(serverInfoCalls()).toBe(1)
        })

        it('ends silently, if the connection is lost, because the reconnect restarts the init', async () => {
            responders['printer.info'] = () => ({ state: 'startup', state_message: 'Printer is not ready' })
            const store = createStore()
            await store.dispatch('server/startKlippyPolling')

            store.commit('socket/setDisconnected')
            responders['server.info'] = () => {
                throw new WebSocketClosedError('WebSocket not open')
            }
            await vi.advanceTimersByTimeAsync(5000)

            expect(setInitializationError).not.toHaveBeenCalled()
            expect(serverInfoCalls()).toBe(2)
        })

        it('can be started again after it ended', async () => {
            const store = createStore()

            await store.dispatch('server/startKlippyPolling')
            await store.dispatch('server/startKlippyPolling')

            expect(serverInfoCalls()).toBe(2)
        })
    })
})
