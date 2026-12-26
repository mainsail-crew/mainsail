import Vue from 'vue'
import { v4 as uuidv4 } from 'uuid'
import router from '@/plugins/router'
import { ActionTree } from 'vuex'
import { ServerState, ServerStateEvent } from '@/store/server/types'
import { camelize, capitalize, formatConsoleMessage } from '@/plugins/helpers'
import { RootState } from '@/store/types'
import { initableServerComponents, maxEventHistory } from '@/store/variables'
import i18n from '@/plugins/i18n'
import { isJsonRpcError, JSON_RPC_METHOD_NOT_FOUND, KLIPPY_UNAVAILABLE } from '@/types/moonraker'
import type { ProcStatUpdateNotification } from '@/types/moonraker/MachineRPC'
import { WebSocketTimeoutError } from '@/plugins/jsonRpcSocket'
import type { mutations } from '@/store/server/mutations'

const LOG_PREFIX = '[Server]'
const logDebug = (...args: unknown[]) => window.console.debug(LOG_PREFIX, ...args)
const logError = (...args: unknown[]) => window.console.error(LOG_PREFIX, ...args)

const KLIPPY_POLLING_INTERVAL = 1000

interface KlippyPolling {
    /** Timer of the next check, null while a check is running */
    timer: number | null
}

/** The running Klippy polling. A check that finishes after its polling was stopped or replaced is ignored */
let klippyPolling: KlippyPolling | null = null

interface RawGcodeEvent {
    message: string
    type: string
    time?: number
}
type ConsoleEventPayload = string | { message: string; type?: string }

function formatGcodeEvent(event: RawGcodeEvent): ServerStateEvent {
    let type = event.type
    if (type === 'response') {
        if (event.message.startsWith('// action:')) type = 'action'
        else if (event.message.startsWith('// debug:')) type = 'debug'
    }

    const formatted = formatConsoleMessage(event.message)
    const formatMessage = event.type === 'command' ? `<a class="command text--blue">${formatted}</a>` : formatted

    return {
        id: uuidv4(),
        date: event.time ? new Date(event.time * 1000) : new Date(),
        message: event.message,
        formatMessage,
        type,
    }
}

export const actions = {
    reset({ commit, dispatch }): void {
        dispatch('stopKlippyPolling')

        commit('reset')
        dispatch('announcements/reset')
        dispatch('authorization/reset')
        dispatch('history/reset')
        dispatch('jobQueue/reset')
        dispatch('power/reset')
        dispatch('sensor/reset')
        dispatch('spoolman/reset')
        dispatch('timelapse/reset')
        dispatch('updateManager/reset')
    },

    async init({ state, dispatch }): Promise<void> {
        logDebug('init')

        // The new Moonraker connection has no printer subscription from the previous one.
        dispatch('stopKlippyPolling')
        dispatch('printer/invalidateInit', undefined, { root: true })

        try {
            await dispatch('initIdentifyClient')
            await dispatch('initServerData')
            // GUI defaults may come from the theme directory loaded by files/init.
            await dispatch('files/init', state.registered_directories, { root: true })
            await dispatch('gui/init', undefined, { root: true })

            await dispatch('initGcodeStore')
            await dispatch('initServerComponents', state.components)
            await dispatch('initKlippyConnection')

            dispatch('socket/setInitializationStep', null, { root: true })
        } catch (e) {
            dispatch('initFailed', e)
        }
    },

    /**
     * Shows a failed init in the connection dialog, where the user can restart it. This is the end of all
     * init errors, that can't propagate any further (server init, notifications, timers).
     */
    initFailed({ dispatch, rootState }, error: unknown): void {
        const message = (error instanceof Error || isJsonRpcError(error) ? error.message : '') || 'Unknown error'
        if (message === 'Unauthorized') {
            dispatch('socket/setConnectionFailed', message, { root: true })
            return
        }

        // connection lost during init -> auto-reconnect restarts the init process
        if (!rootState.socket?.isConnected) return

        logError('init failed:', message, error)
        dispatch('socket/setInitializationError', message, { root: true })
    },

    async initIdentifyClient({ commit, dispatch, rootState }): Promise<void> {
        dispatch('socket/setInitializationStep', i18n.t('ConnectionDialog.IdentifyingClient').toString(), {
            root: true,
        })

        const connection = await Vue.$socket.request('server.connection.identify', {
            client_name: 'mainsail',
            version: rootState.packageVersion,
            type: 'web',
            url: 'https://github.com/mainsail-crew/mainsail',
        })
        commit('setData', connection)
    },

    async initServerData({ dispatch }): Promise<void> {
        dispatch('socket/setInitializationStepComponent', 'ServerInfo', { root: true })
        // Apply each snapshot as it arrives: a slow sibling must not overwrite newer live notifications.
        await Promise.all([
            dispatch('initServerInfo'),
            dispatch('initServerConfig'),
            dispatch('initSystemInfo'),
            dispatch('initProcStats'),
            dispatch('initDatabases'),
        ])
    },

    async initServerInfo({ commit }): Promise<void> {
        const info = await Vue.$socket.request('server.info')
        commit('setData', { ...info, failed_init_components: [] } satisfies Partial<ServerState>)
    },

    async initServerConfig({ commit }): Promise<void> {
        const config = await Vue.$socket.request('server.config')
        commit('setData', { config })
    },

    async initSystemInfo({ commit }): Promise<void> {
        const { system_info } = await Vue.$socket.request('machine.system_info')
        commit('setData', { system_info })
    },

    async initProcStats({ commit }): Promise<void> {
        const stats = await Vue.$socket.request('machine.proc_stats')
        commit('setThrottledState', stats.throttled_state)
        commit('setData', {
            cpu_temp: stats.cpu_temp,
            system_boot_at: new Date(Date.now() - stats.system_uptime * 1000),
            system_cpu_usage: stats.system_cpu_usage,
            network_stats: stats.network,
            moonraker_stats: stats.moonraker_stats.at(-1) ?? null,
        } satisfies Partial<ServerState>)
    },

    async initDatabases({ commit }): Promise<void> {
        const { namespaces } = await Vue.$socket.request('server.database.list')
        commit('setData', { dbNamespaces: namespaces })
    },

    async initServerComponents({ dispatch }, serverComponents: string[]): Promise<void> {
        const pending = new Set(
            serverComponents.map(camelize).filter((name) => initableServerComponents.includes(name))
        )
        const total = pending.size
        if (!total) return

        const updateProgress = (): void => {
            dispatch('socket/setInitializationProgress', Math.round(100 * (1 - pending.size / total)), { root: true })
            const [next] = pending
            if (next) dispatch('socket/setInitializationStepComponent', capitalize(next), { root: true })
        }
        updateProgress()
        await Promise.all(
            Array.from(pending, async (component) => {
                await dispatch(component + '/init')
                pending.delete(component)
                updateProgress()
            })
        )
    },

    async initGcodeStore({ commit, dispatch, rootGetters, rootState }): Promise<void> {
        dispatch('socket/setInitializationStepComponent', 'GcodeStore', { root: true })

        commit('clearGcodeStore')

        const { gcode_store } = await Vue.$socket.request('server.gcode_store')
        const cleared_since = rootState.gui?.console?.cleared_since
        const filters = rootGetters['gui/console/getConsolefilterRules'] as string[]
        const regexFilters = filters
            .map((filter) => {
                try {
                    return new RegExp(filter)
                } catch {
                    logError('invalid console filter:', filter)
                    return null
                }
            })
            .filter((r): r is RegExp => r !== null)

        let events = gcode_store.filter((event) => {
            if (cleared_since && event.time && event.time * 1000 < cleared_since) return false
            return !regexFilters.some((regex) => regex.test(event.message))
        })

        if (events.length > maxEventHistory) {
            events = events.slice(-maxEventHistory)
        }

        commit('setGcodeStore', events.map(formatGcodeEvent))
    },

    async initKlippyConnection({ dispatch }): Promise<void> {
        dispatch('socket/setInitializationStep', i18n.t('ConnectionDialog.CheckingKlipper').toString(), {
            root: true,
        })
        dispatch('socket/setInitializationProgress', null, { root: true })

        await dispatch('startKlippyPolling')
    },

    async checkAndUpdateKlippyState({ state, commit, dispatch, rootState }, polling?: KlippyPolling): Promise<boolean> {
        const isObsolete = () => polling !== undefined && polling !== klippyPolling
        const serverInfo = await Vue.$socket.request('server.info')
        if (isObsolete()) return false

        if (!serverInfo.klippy_connected) {
            commit('setKlippyDisconnected')
            return false
        }

        commit('setKlippyConnected')

        try {
            const printerInfo = await Vue.$socket
                .request('printer.info', undefined, { timeout: 2000 })
                .catch((e: unknown) => {
                    if (isJsonRpcError(e) && e.code === JSON_RPC_METHOD_NOT_FOUND) return null
                    throw e
                })
            if (isObsolete()) return false

            if (printerInfo === null) {
                logDebug('Moonraker has not registered the klippy endpoints yet')
                return false
            }

            if (printerInfo.state !== 'ready') {
                commit('setKlippyState', printerInfo.state)
                commit('setKlippyMessage', printerInfo.state_message)

                // just load commands, if no command is loaded yet. this is necessary to have autocomplete working in the
                // console right after the first load, but klippy is not ready yet
                const commands = rootState.printer?.gcode?.commands ?? {}
                if (Object.keys(commands).length === 0) {
                    dispatch('printer/initGcodes', undefined, { root: true })
                }

                return false
            }

            // printer/init sets the Klippy state after the printer objects are loaded. Klippy can be shut down
            // in the meantime, so the result is the state at the end of the init
            await dispatch('printer/init', undefined, { root: true })
            return state.klippy_state === 'ready'
        } catch (e) {
            if (isObsolete()) return false
            if (e instanceof WebSocketTimeoutError) {
                logDebug('printer.info timed out, klippy might be shutting down')
                commit('setKlippyState', serverInfo.klippy_state)
                commit('setKlippyMessage', 'Klippy not responding')
                return false
            }

            // Klippy was disconnected since the server info was loaded, so it isn't ready anymore. The Klippy
            // state is set by the notification of Moonraker. All other errors propagate.
            if (isJsonRpcError(e) && e.code === KLIPPY_UNAVAILABLE) {
                logDebug('klippy was disconnected while checking its state:', e.message)
                return false
            }

            throw e
        }
    },

    notifyProcStatUpdate({ commit }, payload: Partial<ProcStatUpdateNotification>): void {
        const update: Partial<ServerState> = {
            cpu_temp: payload.cpu_temp,
            moonraker_stats: payload.moonraker_stats,
            network_stats: payload.network,
            system_cpu_usage: payload.system_cpu_usage,
            websocket_count: payload.websocket_connections,
        }
        // a notification may omit values, these must not overwrite the previous ones
        commit('setData', Object.fromEntries(Object.entries(update).filter(([, value]) => value !== undefined)))
    },

    async notifyKlippyReady({ commit, dispatch }): Promise<void> {
        dispatch('stopKlippyPolling')
        commit('setKlippyConnected')

        try {
            await dispatch('printer/init', undefined, { root: true })
        } catch (e) {
            // Klippy was disconnected again during the init, so it is polled until it is back
            if (isJsonRpcError(e) && e.code === KLIPPY_UNAVAILABLE) {
                dispatch('startKlippyPolling')
                return
            }

            // this action is started by a notification, so the error can't propagate
            dispatch('initFailed', e)
        }
    },

    notifyKlippyDisconnected({ commit, dispatch }): void {
        commit('setKlippyDisconnected')
        dispatch('printer/invalidateInit', undefined, { root: true })
        dispatch('stopKlippyPolling')
        dispatch('startKlippyPolling')
    },

    notifyKlippyShutdown({ commit, dispatch }): void {
        commit('setKlippyShutdown')
        dispatch('startKlippyPolling')
    },

    /**
     * Checks the Klippy state every second and inits the printer as soon as Klippy is ready. The polling ends
     * when Klippy is ready, when it is stopped or when a check fails. Resolves after the first check.
     */
    async startKlippyPolling({ dispatch }): Promise<void> {
        if (klippyPolling) return

        const polling: KlippyPolling = { timer: null }
        klippyPolling = polling

        const poll = async (): Promise<void> => {
            polling.timer = null

            let isReady: boolean
            try {
                isReady = await dispatch('checkAndUpdateKlippyState', polling)
            } catch (e) {
                // a stopped polling was replaced by a newer init, so its error is outdated
                if (klippyPolling !== polling) return

                // the polling runs in the background (notifications, timer), so the error can't propagate
                klippyPolling = null
                dispatch('initFailed', e)
                return
            }

            // the polling was stopped while the Klippy state was checked
            if (klippyPolling !== polling) return

            if (isReady) {
                klippyPolling = null
                return
            }

            polling.timer = window.setTimeout(poll, KLIPPY_POLLING_INTERVAL)
        }

        await poll()
    },

    stopKlippyPolling(): void {
        if (klippyPolling && klippyPolling.timer !== null) clearTimeout(klippyPolling.timer)
        klippyPolling = null
    },

    addEvent({ commit, rootGetters }, payload: ConsoleEventPayload): void {
        const { message, type = 'response' } = typeof payload === 'string' ? { message: payload } : payload

        const filters = rootGetters['gui/console/getConsolefilterRules'] as string[]
        const isFiltered = filters.some((filter) => {
            try {
                return new RegExp(filter).test(message)
            } catch {
                logError('invalid console filter:', filter)
                return false
            }
        })
        if (isFiltered) return

        const event = formatGcodeEvent({ message, type })
        commit('addEvent', event)

        const isErrorMessage = ['error', 'response'].includes(event.type) && message.startsWith('!! ')
        const isOnConsolePage = ['/', '/console'].includes(router.currentRoute.path)
        if (isErrorMessage && !isOnConsolePage) Vue.$toast.error(event.formatMessage)
    },

    clearGcodeStore({ commit }): void {
        commit('setData', { console_cleared_this_session: true })
        commit('clearGcodeStore')
    },

    addFailedInitComponent({ commit }, payload: string): void {
        commit('addFailedInitComponent', payload)
    },
} satisfies ActionTree<ServerState, RootState, typeof mutations>
