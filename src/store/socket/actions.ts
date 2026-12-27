import Vue from 'vue'
import { ActionTree } from 'vuex'
import {
    MoonrakerAuthLoginRequest,
    MoonrakerAuthLoginResponse,
    MoonrakerAuthLogoutResponse,
    MoonrakerAuthRefreshJwtRequest,
    MoonrakerAuthRefreshJwtResponse,
    SocketState,
    SocketStateUpdate,
} from '@/store/socket/types'
import { RootState } from '@/store/types'
import type { AccessUserNotification } from '@/types/moonraker/AccessRPC'
import i18n from '@/plugins/i18n'
import { convertName } from '@/plugins/helpers'
import { isRefreshTokenRejected } from '@/plugins/httpClient'
import { requestAuthInfo } from '@/plugins/moonrakerAuth'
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
        // the tokens belong to the previous printer
        commit('clearAuth')
        commit('resetAuthInfo')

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

            case 'notify_user_created':
                dispatch('server/authorization/notifyUserCreated', payload.params[0], { root: true })
                break

            case 'notify_user_deleted':
                dispatch('server/authorization/notifyUserDeleted', payload.params[0], { root: true })
                // Moonraker also ends the sessions of a deleted user, but sends no notify_user_logged_out
                dispatch('notifyUserLoggedOut', payload.params[0])
                break

            case 'notify_user_logged_out':
                dispatch('notifyUserLoggedOut', payload.params[0])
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

    /**
     * Shows the login dialog, if Moonraker rejects a connection that /access/info reported as trusted.
     * The stored refresh token is kept, because Moonraker did not reject the token itself.
     */
    requireLogin({ commit }): void {
        Vue.$socket.close()
        commit('clearAuth')
        commit('setData', { isTrustedClient: false })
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

    async login({ commit, dispatch }, payload: MoonrakerAuthLoginRequest) {
        const response = await Vue.$http.post<MoonrakerAuthLoginResponse, MoonrakerAuthLoginRequest>(
            '/access/login',
            payload
        )

        commit('setAuthTokens', {
            accessToken: response.data.token,
            refreshToken: response.data.refresh_token,
            username: response.data.username,
            source: response.data.source,
        })

        Vue.$refreshTokenStorage.set(response.data.refresh_token, {
            username: response.data.username,
            source: response.data.source,
        })

        // the farm can contain the same printer, and it uses the same stored token
        dispatch('farm/connectWithStoredLogin', undefined, { root: true })

        return response.data
    },

    async logout({ commit }) {
        try {
            await Vue.$http.post<MoonrakerAuthLogoutResponse>('/access/logout')
        } catch (error) {
            window.console.error('Logout failed:', error)
        } finally {
            commit('clearAuth')
            Vue.$refreshTokenStorage.remove()
        }
    },

    /**
     * Moonraker ends all sessions of a user at once, so a logout in one tab or device also affects all others.
     * Reconnecting shows the login dialog, if a login is required. Unlike a page reload, it keeps unsaved changes.
     */
    notifyUserLoggedOut({ commit, state }, payload: AccessUserNotification): void {
        if (state.username !== payload.username) return

        commit('clearAuth')
        // all tabs share the stored token, so it may belong to another user who logged in later
        if (Vue.$refreshTokenStorage.get()?.username === payload.username) Vue.$refreshTokenStorage.remove()

        Vue.$socket.reconnect()
    },

    async refreshAccessToken({ commit, state }) {
        const refreshToken = state.refreshToken || Vue.$refreshTokenStorage.getRefreshToken()
        if (!refreshToken) throw new Error('No refresh token available')

        const response = await Vue.$http.post<MoonrakerAuthRefreshJwtResponse, MoonrakerAuthRefreshJwtRequest>(
            '/access/refresh_jwt',
            { refresh_token: refreshToken }
        )

        commit('setAuthTokens', {
            accessToken: response.data.token,
            refreshToken,
            username: response.data.username,
            source: response.data.source,
        })

        return response.data
    },

    /**
     * Restores the session with the stored refresh token.
     * Returns false if there is no valid refresh token. Throws if Moonraker could not check the token.
     */
    async restoreSession({ commit, dispatch, state }): Promise<boolean> {
        if (!state.refreshToken && !Vue.$refreshTokenStorage.getRefreshToken()) return false

        try {
            await dispatch('refreshAccessToken')
            return true
        } catch (error) {
            // let the caller retry
            if (!isRefreshTokenRejected(error)) throw error

            commit('clearAuth')
            Vue.$refreshTokenStorage.remove()
            return false
        }
    },

    async fetchAuthInfo({ commit }): Promise<void> {
        const authInfo = await requestAuthInfo()

        commit('setAuthInfo', {
            loginRequired: authInfo.login_required,
            trusted: authInfo.trusted,
            availableSources: authInfo.available_sources,
            defaultSource: authInfo.default_source,
        })
    },

    async getOneshotToken(): Promise<string> {
        const response = await Vue.$http.get<string>('/access/oneshot_token')

        return response.data
    },

    /**
     * Adds a oneshot token to a Moonraker URL, for requests that can't send an Authorization header.
     * The token works for one request and expires after 5 seconds, so call this right before the request.
     * Returns the plain URL if the user is not logged in (trusted client).
     */
    async addOneshotToken({ dispatch, state }, url: string): Promise<string> {
        if (!state.accessToken) return url

        const token: string = await dispatch('getOneshotToken')
        const separator = url.includes('?') ? '&' : '?'

        return `${url}${separator}token=${encodeURIComponent(token)}`
    },
} satisfies ActionTree<SocketState, RootState, typeof mutations>
