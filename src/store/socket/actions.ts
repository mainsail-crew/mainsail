import Vue from 'vue'
import { ActionTree } from 'vuex'
import { SocketState, SocketStateUpdate } from '@/store/socket/types'
import { RootState } from '@/store/types'
import i18n from '@/plugins/i18n'
import { convertName } from '@/plugins/helpers'
import type { mutations } from '@/store/socket/mutations'

export const actions = {
    reset({ commit }) {
        commit('setDisconnected')
        commit('clearLoadings')
    },

    setData({ commit }, payload: SocketStateUpdate | { socket: SocketStateUpdate }) {
        commit('setData', payload)
    },

    setSocket({ commit, getters }, payload: { hostname: string; port: number; path: string }): void {
        commit('setData', payload)

        Vue.$socket.close()
        Vue.$socket.setUrl(getters.getWebsocketUrl)
        Vue.$socket.reconnect()
    },

    onOpen({ commit, dispatch }) {
        //set socket connection to connected
        commit('setConnected')
        commit('resetInitialization')

        // init server
        dispatch('server/init', undefined, { root: true })
    },

    onClose({ commit }) {
        commit('setDisconnected')
    },

    onMessage({ commit, dispatch }, payload) {
        switch (payload.method) {
            case 'notify_status_update':
                dispatch('printer/notifyStatusUpdate', payload.params[0], { root: true })
                break

            case 'notify_gcode_response':
                dispatch('server/addEvent', payload.params[0], { root: true })
                break

            case 'notify_klippy_ready':
                dispatch('server/notifyKlippyReady', undefined, { root: true })
                break

            case 'notify_klippy_disconnected':
                dispatch('server/notifyKlippyDisconnected', undefined, { root: true })
                break

            case 'notify_klippy_shutdown':
                dispatch('server/notifyKlippyShutdown', undefined, { root: true })
                break

            case 'notify_proc_stat_update':
                dispatch('server/notifyProcStatUpdate', payload.params[0], { root: true })
                break

            case 'notify_cpu_throttled':
                commit('server/setThrottledState', payload.params[0], { root: true })
                break

            case 'notify_filelist_changed':
                dispatch('files/onFilelistChanged', payload.params[0], { root: true })
                break

            case 'notify_power_changed':
                dispatch('server/power/notifyPowerChanged', payload.params[0], { root: true })
                break

            case 'notify_update_response':
                dispatch('server/updateManager/notifyUpdateResponse', payload.params[0], { root: true })
                break

            case 'notify_update_refreshed':
                dispatch('server/updateManager/notifyUpdateRefreshed', payload.params[0], { root: true })
                break

            case 'notify_history_changed':
                dispatch('server/history/notifyHistoryChanged', payload.params[0], { root: true })
                break

            case 'notify_service_state_changed':
                commit('server/updateServiceState', payload.params[0], { root: true })
                break

            case 'notify_timelapse_event':
                dispatch('server/timelapse/notifyTimelapseEvent', payload.params[0], { root: true })
                break

            case 'notify_job_queue_changed':
                dispatch('server/jobQueue/notifyJobQueueChanged', payload.params[0], { root: true })
                break

            case 'notify_announcement_update':
                dispatch('server/announcements/notifyAnnouncementUpdate', payload.params[0], { root: true })
                break

            case 'notify_announcement_dismissed':
                dispatch('server/announcements/notifyAnnouncementDismissed', payload.params[0], { root: true })
                break

            case 'notify_announcement_wake':
                dispatch('server/announcements/notifyAnnouncementWake', payload.params[0], { root: true })
                break

            case 'notify_webcams_changed':
                dispatch('gui/webcams/notifyWebcamsChanged', payload.params[0], { root: true })
                break

            case 'notify_active_spool_set':
                dispatch('server/spoolman/notifyActiveSpoolSet', payload.params[0], { root: true })
                break

            case 'notify_spoolman_status_changed':
                dispatch('server/spoolman/notifySpoolmanStatusChanged', payload.params[0], { root: true })
                break

            case 'notify_sensor_update':
                dispatch('server/sensor/notifySensorUpdate', payload.params[0], { root: true })
                break

            default:
                window.console.debug(payload)
        }
    },

    addLoading({ commit }, payload: string) {
        commit('addLoading', payload)
    },

    removeLoading({ commit }, payload: string) {
        commit('removeLoading', payload)
    },

    clearLoadings({ commit }) {
        commit('clearLoadings')
    },

    reportDebug(_, payload: unknown) {
        window.console.log(payload)
    },

    setConnectionFailed({ commit }, payload?: string) {
        commit('setDisconnected', payload)
    },

    setInitializationStep({ commit }, payload: string | null) {
        commit('setInitializationStep', payload)
    },

    setInitializationStepComponent({ commit }, component: string) {
        const translationKey = `ConnectionDialog.InitComponents.${component}`
        let componentName = convertName(component)
        if (i18n.te(translationKey)) {
            componentName = i18n.t(translationKey).toString()
        }

        const output = i18n.t('ConnectionDialog.LoadingComponent', { component: componentName }).toString()

        commit('setInitializationStep', output)
    },

    setInitializationProgress({ commit }, payload: number | null) {
        commit('setInitializationProgress', payload)
    },

    setInitializationError({ commit }, payload: string | null) {
        commit('setInitializationError', payload)
    },

    resetInitialization({ commit }) {
        commit('resetInitialization')
    },
} satisfies ActionTree<SocketState, RootState, typeof mutations>
