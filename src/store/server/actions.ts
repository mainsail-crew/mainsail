import Vue from 'vue'
import { v4 as uuidv4 } from 'uuid'
import router from '@/plugins/router'
import { ActionTree } from 'vuex'
import { ServerState, ServerStateEvent } from '@/store/server/types'
import { camelize, capitalize, convertName, formatConsoleMessage } from '@/plugins/helpers'
import { RootState } from '@/store/types'
import { initableServerComponents, maxEventHistory } from '@/store/variables'
import i18n from '@/plugins/i18n'
import { isJsonRpcError, KLIPPY_UNAVAILABLE } from '@/types/moonraker'
import type { JsonRpcError } from '@/types/moonraker'
import { WebSocketTimeoutError } from '@/plugins/jsonRpcSocket'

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

export const actions: ActionTree<ServerState, RootState> = {
    reset({ commit, dispatch }) {
        dispatch('stopKlippyPolling')

        commit('reset')
        dispatch('announcements/reset')
        dispatch('history/reset')
        dispatch('jobQueue/reset')
        dispatch('power/reset')
        dispatch('sensor/reset')
        dispatch('spoolman/reset')
        dispatch('timelapse/reset')
        dispatch('updateManager/reset')
    },

    async init({ dispatch }) {
        logDebug('init')

        // The new Moonraker connection has no printer subscription from the previous one.
        dispatch('stopKlippyPolling')
        dispatch('printer/invalidateInit', null, { root: true })

        try {
            await dispatch('initIdentifyClient')
            const { components, registeredDirectories } = (await dispatch('initServerInfo')) as {
                components: string[]
                registeredDirectories: string[]
            }
            await dispatch('initServerConfig')
            await dispatch('initSystemInfo')
            await dispatch('initProcStats')
            await dispatch('initDatabases')

            await dispatch('files/init', registeredDirectories, { root: true })

            await dispatch('gui/init', null, { root: true })

            await dispatch('initServerComponents', components)
            await dispatch('initGcodeStore')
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
    initFailed({ dispatch, rootState }, error: unknown) {
        const message = (error as JsonRpcError).message || 'Unknown error'
        if (message === 'Unauthorized') {
            dispatch('socket/setConnectionFailed', message, { root: true })
            return
        }

        // connection lost during init -> auto-reconnect restarts the init process
        if (!rootState.socket?.isConnected) return

        logError('init failed:', message, error)
        dispatch('socket/setInitializationError', message, { root: true })
    },

    async initIdentifyClient({ commit, dispatch, rootState }) {
        dispatch('socket/setInitializationStep', i18n.t('ConnectionDialog.IdentifyingClient').toString(), {
            root: true,
        })

        const connection = await Vue.$socket.emitAndWait('server.connection.identify', {
            client_name: 'mainsail',
            version: rootState.packageVersion,
            type: 'web',
            url: 'https://github.com/mainsail-crew/mainsail',
        })
        commit('setConnectionId', connection.connection_id)
    },

    async initServerInfo({ commit, dispatch }) {
        dispatch('socket/setInitializationStepComponent', 'ServerInfo', { root: true })

        const serverInfo = await Vue.$socket.emitAndWait('server.info')
        commit('setData', serverInfo)

        return {
            components: serverInfo.components ?? [],
            registeredDirectories: serverInfo.registered_directories ?? [],
        }
    },

    async initServerConfig({ commit, dispatch }) {
        dispatch('socket/setInitializationStepComponent', 'ServerConfig', { root: true })

        const serverConfig = await Vue.$socket.emitAndWait('server.config')
        commit('setData', { config: serverConfig })
    },

    async initSystemInfo({ commit, dispatch }) {
        dispatch('socket/setInitializationStepComponent', 'SystemInfo', { root: true })

        const systemInfo = await Vue.$socket.emitAndWait('machine.system_info')
        commit('setData', { system_info: systemInfo.system_info })
    },

    async initProcStats({ commit, dispatch }) {
        dispatch('socket/setInitializationStepComponent', 'ProcStats', { root: true })

        const procStats = await Vue.$socket.emitAndWait('machine.proc_stats')

        commit('setThrottledState', procStats.throttled_state)
        if (procStats.system_uptime) {
            const system_boot_at = new Date(Date.now() - procStats.system_uptime * 1000)
            commit('setData', { system_boot_at })
        }
    },

    async initDatabases({ commit, dispatch }) {
        dispatch('socket/setInitializationStepComponent', 'Database', { root: true })

        const dbList = await Vue.$socket.emitAndWait('server.database.list')
        commit('setData', { dbNamespaces: dbList.namespaces })
    },

    async initServerComponents({ dispatch }, serverComponents: string[]) {
        const componentsToInit = serverComponents.filter((component: string) =>
            initableServerComponents.includes(camelize(component))
        )
        const totalComponents = componentsToInit.length
        if (totalComponents === 0) return

        for (let i = 0; i < totalComponents; i++) {
            const component = componentsToInit[i]
            logDebug('init component:', convertName(component))

            const progress = Math.round((i / totalComponents) * 100)
            dispatch('socket/setInitializationProgress', progress, { root: true })
            dispatch('socket/setInitializationStepComponent', capitalize(camelize(component)), { root: true })

            await dispatch('server/' + camelize(component) + '/init', {}, { root: true })
        }
    },

    async initGcodeStore({ commit, dispatch, rootGetters, rootState }) {
        dispatch('socket/setInitializationStepComponent', 'GcodeStore', { root: true })

        commit('clearGcodeStore')

        const { gcode_store } = await Vue.$socket.emitAndWait('server.gcode_store')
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

        let events = gcode_store.filter((event: RawGcodeEvent) => {
            if (cleared_since && event.time && event.time * 1000 < cleared_since) return false
            return !regexFilters.some((regex) => regex.test(event.message))
        })

        if (events.length > maxEventHistory) {
            events = events.slice(-maxEventHistory)
        }

        commit('setGcodeStore', events.map(formatGcodeEvent))
    },

    async initKlippyConnection({ dispatch }) {
        dispatch('socket/setInitializationStep', i18n.t('ConnectionDialog.CheckingKlipper').toString(), {
            root: true,
        })
        dispatch('socket/setInitializationProgress', null, { root: true })

        await dispatch('startKlippyPolling')
    },

    async checkAndUpdateKlippyState({ state, commit, dispatch, rootState }, polling?: KlippyPolling): Promise<boolean> {
        const isObsolete = () => polling !== undefined && polling !== klippyPolling
        const serverInfo = await Vue.$socket.emitAndWait('server.info')
        if (isObsolete()) return false

        if (!serverInfo.klippy_connected) {
            commit('setKlippyDisconnected')
            return false
        }

        commit('setKlippyConnected')

        try {
            const printerInfo = await Vue.$socket.emitAndWait('printer.info', undefined, { timeout: 2000 })
            if (isObsolete()) return false

            if (printerInfo.state !== 'ready') {
                commit('setKlippyState', printerInfo.state)
                commit('setKlippyMessage', printerInfo.state_message)

                // just load commands, if no command is loaded yet. this is necessary to have autocomplete working in the
                // console right after the first load, but klippy is not ready yet
                const commands = rootState.printer?.gcode?.commands ?? {}
                if (Object.keys(commands).length === 0) {
                    dispatch('printer/initGcodes', null, { root: true })
                }

                return false
            }

            // printer/init sets the Klippy state after the printer objects are loaded. Klippy can be shut down
            // in the meantime, so the result is the state at the end of the init
            await dispatch('printer/init', null, { root: true })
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

    updateProcStats({ commit }, payload) {
        if ('cpu_temp' in payload) commit('setCpuTemp', payload.cpu_temp)
        if ('moonraker_stats' in payload) commit('setMoonrakerStats', payload.moonraker_stats)
        if ('network' in payload) commit('setNetworkStats', payload.network)
        if ('system_cpu_usage' in payload) commit('setCpuStats', payload.system_cpu_usage)
    },

    async setKlippyReady({ commit, dispatch }) {
        dispatch('stopKlippyPolling')
        commit('setKlippyConnected')

        try {
            await dispatch('printer/init', null, { root: true })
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

    setKlippyDisconnected({ commit, dispatch }) {
        commit('setKlippyDisconnected')
        dispatch('printer/invalidateInit', null, { root: true })
        dispatch('stopKlippyPolling')
        dispatch('startKlippyPolling')
    },

    setKlippyShutdown({ commit, dispatch }) {
        commit('setKlippyShutdown')
        dispatch('startKlippyPolling')
    },

    /**
     * Checks the Klippy state every second and inits the printer as soon as Klippy is ready. The polling ends
     * when Klippy is ready, when it is stopped or when a check fails. Resolves after the first check.
     */
    async startKlippyPolling({ dispatch }) {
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

    stopKlippyPolling() {
        if (klippyPolling && klippyPolling.timer !== null) clearTimeout(klippyPolling.timer)
        klippyPolling = null
    },

    addRootDirectory({ commit, state }, data) {
        if (state.registered_directories.includes(data.item.root)) return

        commit('addRootDirectory', { name: data.item.root })
    },

    addEvent({ commit, rootGetters }, payload) {
        const type = typeof payload === 'object' && 'type' in payload ? payload.type : 'response'
        let message: string
        if (typeof payload === 'string') {
            message = payload
        } else if ('message' in payload) {
            message = payload.message
        } else if ('result' in payload) {
            message = payload.result
        } else if ('error' in payload) {
            message = payload.error.message
        } else return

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

    clearGcodeStore({ commit }) {
        commit('setConsoleClearedThisSession')
        commit('clearGcodeStore')
    },

    serviceStateChanged({ commit }, payload) {
        commit('updateServiceState', payload)
    },

    addFailedInitComponent({ commit }, payload) {
        commit('removeComponent', payload)
        commit('addFailedInitComponent', payload)
    },
}
