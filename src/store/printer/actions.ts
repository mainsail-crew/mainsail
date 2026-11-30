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
    reset({ commit, dispatch }): void {
        commit('reset')
        // dispatch instead of commit, so the update interval of the temperature history is cleared too
        dispatch('tempHistory/reset')
        commit('socket/clearLoadings', null, { root: true })
    },

    /**
     * Loads the printer info and subscribes to all printer objects. The Klippy state is set at the end,
     * so the GUI shows the printer as ready only after the printer objects are loaded.
     * Errors are only logged, because the init is started in the background when Klippy becomes ready.
     */
    init({ dispatch }): Promise<void> {
        if (pendingInit) return pendingInit

        pendingInit = dispatch('initPrinter').finally(() => {
            pendingInit = null
        })

        return pendingInit
    },

    async initPrinter({ commit, dispatch }): Promise<void> {
        logDebug('init')
        await dispatch('reset')

        try {
            const info = await Vue.$socket.emitAndWait('printer.info')
            commit('setInfo', info)

            try {
                await dispatch('initSubscriptions')
            } catch (error) {
                // the GUI still works without the printer objects, so the Klippy state is set anyway
                logError('Failed to subscribe to the printer objects:', error)
            }

            commit('server/setKlippyState', info.state, { root: true })
            commit('server/setKlippyMessage', info.state_message, { root: true })
        } catch (error) {
            logError('Failed to load the printer info:', error)
        }
    },

    async initSubscriptions({ dispatch }): Promise<void> {
        const { objects } = await Vue.$socket.emitAndWait('printer.objects.list')
        const subscriptions = Object.fromEntries(
            objects.filter((name) => !SUBSCRIPTION_BLOCKLIST.includes(name.split(' ')[0])).map((name) => [name, null])
        )

        if (Object.keys(subscriptions).length > 0) {
            const { status } = await Vue.$socket.emitAndWait('printer.objects.subscribe', { objects: subscriptions })

            // don't show the results of a previous screws tilt calculation after a reload
            const screwsTiltAdjust = status.screws_tilt_adjust
            await dispatch(
                'updateStatus',
                screwsTiltAdjust
                    ? { ...status, screws_tilt_adjust: { ...screwsTiltAdjust, error: false, results: {} } }
                    : status
            )

            setTimeout(() => dispatch('refreshCanExtrude'), CAN_EXTRUDE_REFRESH_DELAY)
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

    async refreshCanExtrude({ dispatch, state }): Promise<void> {
        const extruders = Object.keys(state).filter((name): name is ExtruderKey => EXTRUDER_OBJECT.test(name))
        if (!extruders.length) return

        const objects: PrinterObjectsRequest = {}
        extruders.forEach((name) => (objects[name] = ['can_extrude']))

        try {
            const { status } = await Vue.$socket.emitAndWait('printer.objects.query', { objects })
            await dispatch('updateStatus', status)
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
