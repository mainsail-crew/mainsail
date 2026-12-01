import Vue from 'vue'
import { ActionTree } from 'vuex'
import { PrinterState } from '@/store/printer/types'
import { RootState } from '@/store/types'
import type {
    PrinterObjectsRequest,
    PrinterObjectsStatus,
    PrinterStatusUpdateNotification,
} from '@/types/moonraker/PrinterRPC'
import type { ExtruderKey } from '@/types/klipper/status'

const LOG_PREFIX = '[Printer]'
const logDebug = (...args: unknown[]) => window.console.debug(LOG_PREFIX, ...args)
const logError = (...args: unknown[]) => window.console.error(LOG_PREFIX, ...args)

/** Printer object types, that are not subscribed */
const SUBSCRIPTION_BLOCKLIST = ['menu']
const EXTRUDER_OBJECT = /^extruder\d*$/
/** can_extrude is outdated in the subscription response after a Klipper restart, so it is queried again later */
const CAN_EXTRUDE_REFRESH_DELAY = 200
const EMERGENCY_STOP_COMMAND = 'm112'

/** Klippy ready notifications and the Klippy state polling can both start the init, so they share one run */
let pendingInit: Promise<void> | null = null
let printerSession = 0

function invalidateInit(): void {
    printerSession++
    pendingInit = null
}

/** Values of the printer config, that the G-Code viewer caches to show them without a connected printer */
const gcodeviewerCacheUpdate = (status: PrinterObjectsStatus): Record<string, unknown> => {
    const settings = status.configfile?.settings as Record<string, Record<string, unknown>> | undefined
    const update: Record<string, unknown> = {}

    if (settings?.printer?.kinematics) update.kinematics = settings.printer.kinematics
    if (status.toolhead?.axis_maximum) update.axis_maximum = status.toolhead.axis_maximum
    if (status.toolhead?.axis_minimum) update.axis_minimum = status.toolhead.axis_minimum

    return update
}

export const actions: ActionTree<PrinterState, RootState> = {
    invalidateInit,

    reset({ commit, dispatch }): void {
        invalidateInit()
        commit('reset')
        // dispatch instead of commit, so the update interval of the temperature history is cleared too
        dispatch('tempHistory/reset')
        commit('socket/clearLoadings', null, { root: true })
    },

    /**
     * Subscribes to all printer objects and loads the printer info. The Klippy state is set at the end,
     * so the GUI shows the printer as ready only after the printer objects are loaded.
     * Rejects, if a request fails. The Klippy state stays unchanged then.
     */
    init({ dispatch }): Promise<void> {
        if (pendingInit) return pendingInit

        // reset synchronously clears the previous session before starting its replacement
        dispatch('reset')
        const session = printerSession
        pendingInit = dispatch('initPrinter', session)
            .catch((error) => {
                // A disconnected session no longer owns the connection dialog or the polling loop.
                if (session === printerSession) throw error
            })
            .finally(() => {
                if (session === printerSession) pendingInit = null
            })

        return pendingInit
    },

    async initPrinter({ commit, dispatch }, session: number): Promise<void> {
        logDebug('init')
        await dispatch('initSubscriptions', session)
        if (session !== printerSession) return

        // The printer info is loaded after the subscription, so the Klippy state is up to date when it is set.
        // An older state would overwrite a Klippy shutdown, that was reported during the subscription.
        const info = await Vue.$socket.emitAndWait('printer.info')
        if (session !== printerSession) return

        commit('setInfo', info)
        commit('server/setKlippyState', info.state, { root: true })
        commit('server/setKlippyMessage', info.state_message, { root: true })
    },

    async initSubscriptions({ dispatch }, session: number): Promise<void> {
        const { objects } = await Vue.$socket.emitAndWait('printer.objects.list')
        if (session !== printerSession) return

        const subscriptions = Object.fromEntries(
            objects.filter((name) => !SUBSCRIPTION_BLOCKLIST.includes(name.split(' ')[0])).map((name) => [name, null])
        )

        if (Object.keys(subscriptions).length > 0) {
            const { status } = await Vue.$socket.emitAndWait('printer.objects.subscribe', { objects: subscriptions })

            if (session !== printerSession) return

            // don't show the results of a previous screws tilt calculation after a reload
            const screwsTiltAdjust = status.screws_tilt_adjust
            await dispatch(
                'updateStatus',
                screwsTiltAdjust
                    ? { ...status, screws_tilt_adjust: { ...screwsTiltAdjust, error: false, results: {} } }
                    : status
            )

            if (session !== printerSession) return
            setTimeout(() => dispatch('refreshCanExtrude', session), CAN_EXTRUDE_REFRESH_DELAY)
        }

        // needs the available heaters & sensors from the subscription
        await dispatch('tempHistory/init')
    },

    /** Loads the G-Code commands, so the console autocomplete also works while Klippy isn't ready */
    async initGcodes({ commit }): Promise<void> {
        try {
            const { status } = await Vue.$socket.emitAndWait('printer.objects.query', {
                objects: { gcode: ['commands'] },
            })
            commit('setStatus', status)
        } catch (error) {
            logError('Failed to load the G-Code commands:', error)
        }
    },

    async refreshCanExtrude({ dispatch, state }, session: number): Promise<void> {
        if (session !== printerSession) return

        const extruders = Object.keys(state).filter((name): name is ExtruderKey => EXTRUDER_OBJECT.test(name))
        if (!extruders.length) return

        const objects: PrinterObjectsRequest = {}
        extruders.forEach((name) => (objects[name] = ['can_extrude']))

        try {
            const { status } = await Vue.$socket.emitAndWait('printer.objects.query', { objects })
            if (session === printerSession) await dispatch('updateStatus', status)
        } catch (error) {
            logError('Failed to refresh can_extrude:', error)
        }
    },

    notifyStatusUpdate({ dispatch }, payload: PrinterStatusUpdateNotification): Promise<void> {
        return dispatch('updateStatus', payload)
    },

    async updateStatus({ commit, dispatch }, status: PrinterObjectsStatus): Promise<void> {
        commit('setStatus', status)

        const cacheUpdate = gcodeviewerCacheUpdate(status)
        if (Object.keys(cacheUpdate).length) await dispatch('gui/updateGcodeviewerCache', cacheUpdate, { root: true })
    },

    /** Queries the state of all endstops */
    async queryEndstops({ commit }): Promise<void> {
        const endstops = await Vue.$socket.emitAndWait('printer.query_endstops.status', undefined, {
            loading: 'queryEndstops',
        })

        commit('setEndstops', endstops)
    },

    /**
     * Adds a G-Code script to the console and sends it, M112 triggers an emergency stop immediately.
     * Resolves when Klipper has finished the script. Errors are only logged, because Klipper also
     * reports G-Code errors in the console.
     */
    async sendGcode({ dispatch }, script: string): Promise<void> {
        await dispatch('server/addEvent', { message: script, type: 'command' }, { root: true })

        try {
            if (script.toLowerCase().trim() === EMERGENCY_STOP_COMMAND) {
                await Vue.$socket.emitAndWait('printer.emergency_stop')
                return
            }

            await Vue.$socket.emitAndWait('printer.gcode.script', { script })
        } catch (e) {
            logError('Failed to send the G-Code', script, e)
        }
    },

    clearScrewsTiltAdjust({ commit }): void {
        commit('clearScrewsTiltAdjust')
    },
}
