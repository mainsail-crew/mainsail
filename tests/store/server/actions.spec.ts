import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import Vue from 'vue'
import Vuex, { Store } from 'vuex'
import { actions } from '@/store/server/actions'
import { mutations } from '@/store/server/mutations'
import type { ServerState } from '@/store/server/types'
import { WebSocketTimeoutError } from '@/plugins/jsonRpcSocket'

vi.mock('@/plugins/i18n', () => ({ default: { t: (key: string) => key } }))
vi.mock('@/plugins/router', () => ({ default: {} }))

Vue.use(Vuex)

type Responder = () => unknown

let responders: Record<string, Responder>
const emitAndWait = vi.fn(async (method: string) => {
    const responder = responders[method]
    if (!responder) throw { code: -32601, message: `Method not found: ${method}` }

    return responder()
})
const windowStub = { console: { error: vi.fn(), debug: vi.fn() } }
/** Fake of printer/init, it gets the store to set the Klippy state like the real action */
let printerInit: (store: Store<unknown>) => void

const createStore = () => {
    const store: Store<unknown> = new Store({
        modules: {
            server: {
                namespaced: true,
                state: () =>
                    ({
                        klippy_connected: false,
                        klippy_state: '',
                        klippy_message: '',
                        klippy_polling_timer: null,
                    }) as ServerState,
                actions,
                mutations,
            },
            printer: {
                namespaced: true,
                state: () => ({ gcode: { commands: { G28: {} } } }),
                actions: { init: () => printerInit(store) },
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
        emitAndWait.mockClear()
        windowStub.console.error.mockClear()
        Vue.$socket = { emitAndWait } as unknown as typeof Vue.$socket
        vi.stubGlobal('window', windowStub)

        responders = {
            'server.info': () => ({ klippy_connected: true, klippy_state: 'ready' }),
            'printer.info': () => ({ state: 'ready', state_message: 'Printer is ready' }),
        }
        printerInit = setKlippyReady
    })

    afterEach(() => {
        vi.unstubAllGlobals()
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

        it('propagates other errors of the printer init', async () => {
            const error = { code: 400, message: 'Subscription failed' }
            printerInit = () => {
                throw error
            }
            const store = createStore()

            await expect(store.dispatch('server/checkAndUpdateKlippyState')).rejects.toBe(error)

            expect(serverState(store).klippy_state).not.toBe('ready')
        })
    })

    describe('setKlippyReady', () => {
        it('inits the printer', async () => {
            const store = createStore()

            await store.dispatch('server/setKlippyReady')

            expect(serverState(store).klippy_state).toBe('ready')
        })

        it('logs a failed printer init without changing the Klippy state', async () => {
            const error = { code: 400, message: 'Subscription failed' }
            printerInit = () => {
                throw error
            }
            const store = createStore()
            store.commit('server/setKlippyState', 'startup')

            await expect(store.dispatch('server/setKlippyReady')).resolves.toBeUndefined()

            expect(serverState(store).klippy_state).toBe('startup')
            expect(windowStub.console.error).toHaveBeenCalledWith('[Server]', 'printer init failed:', error)
        })
    })
})
