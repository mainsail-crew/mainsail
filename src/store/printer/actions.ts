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
import {
    CAN_EXTRUDE_REFRESH_DELAY,
    EMERGENCY_STOP_COMMAND,
    EXTRUDER_OBJECT,
    gcodeviewerCacheUpdate,
    logDebug,
    logError,
    SUBSCRIPTION_BLOCKLIST,
} from '@/store/printer/helpers'

/** Shared by Klippy ready notifications and Klippy state polling */
let pendingInit: Promise<void> | null = null
let printerSession = 0

function invalidateInit(): void {
    printerSession++
    pendingInit = null
}

export const actions: ActionTree<PrinterState, RootState> = {
    invalidateInit,

    reset({ commit, dispatch }): void {
        invalidateInit()
        commit('reset')
        // dispatch, so the temp history interval is cleared too
        dispatch('tempHistory/reset')
        commit('socket/clearLoadings', null, { root: true })
    },

    init({ dispatch }): Promise<void> {
        if (pendingInit) return pendingInit

        dispatch('reset')
        const session = printerSession
        pendingInit = dispatch('initPrinter', session)
            .catch((error) => {
                // ignore errors of outdated sessions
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

        // load info after subscribing, so a stale state can't overwrite a shutdown reported meanwhile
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

            // hide stale screws tilt results after a reload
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

        // needs heaters & sensors from the subscription
        await dispatch('tempHistory/init')
    },

    /** For console autocomplete while Klippy isn't ready */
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

    async queryEndstops({ commit }): Promise<void> {
        const endstops = await Vue.$socket.emitAndWait('printer.query_endstops.status', undefined, {
            loading: 'queryEndstops',
        })

        commit('setEndstops', endstops)
    },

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
