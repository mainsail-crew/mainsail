import Vue from 'vue'
import { ActionTree } from 'vuex'
import { SocketState } from '@/store/socket/types'
import { RootState } from '@/store/types'
import i18n from '@/plugins/i18n'
import { convertName } from '@/plugins/helpers'

export const actions: ActionTree<SocketState, RootState> = {
    reset({ commit }) {
        commit('setDisconnected')
        commit('clearLoadings')
        commit('reset')
    },

    setData({ commit }, payload) {
        commit('setData', payload)
    },

    setSocket({ commit, getters }, payload: { hostname: string; port: number; path: string }): void {
        commit('setData', payload)

        Vue.$socket.close()
        Vue.$socket.setUrl(getters.getWebsocketUrl)
        Vue.$socket.reconnect()
    },

    onOpen({ commit, dispatch, rootState }) {
        //set socket connection to connected
        commit('setConnected')
        commit('resetInitialization')

        // init server
        dispatch('server/init', null, { root: true })

        if (!rootState?.server?.updateManager?.updateResponse.complete)
            commit('server/updateManager/setStatus', { busy: false }, { root: true })
    },

    onClose({ commit }) {
        commit('setDisconnected')
    },

    onMessage({ commit, dispatch }, payload) {
        switch (payload.method) {
            case 'notify_status_update':
                dispatch('printer/getData', payload.params[0], { root: true })
                break

            case 'notify_gcode_response':
                dispatch('server/addEvent', Object.assign({ result: payload.params[0] }, { send: false }), {
                    root: true,
                })
                break

            case 'notify_klippy_ready':
                dispatch('server/setKlippyReady', null, { root: true })
                break

            case 'notify_klippy_disconnected':
                dispatch('server/setKlippyDisconnected', null, { root: true })
                break

            case 'notify_klippy_shutdown':
                dispatch('server/setKlippyShutdown', null, { root: true })
                break

            case 'notify_proc_stat_update':
                dispatch('server/updateProcStats', payload.params[0], { root: true })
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
                dispatch('server/serviceStateChanged', payload.params[0], { root: true })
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

    // TODO: remove after converting to async init server components
    addInitModule({ commit }, payload: string) {
        commit('addInitModule', payload)
    },

    // TODO: remove after converting to async init server components
    removeInitModule({ commit }, payload: string) {
        commit('removeInitModule', payload)
    },

    // TODO: remove after converting to async init server components
    removeInitComponent({ commit }, payload: string) {
        commit('removeInitComponent', payload)
    },

    reportDebug(_, payload) {
        window.console.log(payload)
    },

    setConnectionFailed({ commit }, payload) {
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
}
