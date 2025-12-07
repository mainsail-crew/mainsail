import Vue from 'vue'
import { MutationTree } from 'vuex'
import { MoonrakerAuthSource, SocketState, SocketStateUpdate } from '@/store/socket/types'

export const mutations = {
    setConnected(state) {
        Vue.set(state, 'isConnected', true)
        Vue.set(state, 'isConnecting', false)
        Vue.set(state, 'connectingFailed', false)
    },

    setDisconnected(state, message?: string) {
        Vue.set(state, 'isConnected', false)
        Vue.set(state, 'isConnecting', false)
        Vue.set(state, 'connectingFailed', true)
        Vue.set(state, 'connection_id', null)

        if (message) Vue.set(state, 'connectionFailedMessage', message)
    },

    setData(state, payload: SocketStateUpdate | { socket: SocketStateUpdate }) {
        if ('socket' in payload) payload = payload.socket

        Object.entries(payload).forEach(([key, value]) => {
            // the port of a remote printer is a string, if it was entered in a form or quoted in the config.json
            Vue.set(state, key, key === 'port' ? Number(value) : value)
        })
    },

    addLoading(state, payload: string) {
        state.loadings.push(payload)
    },

    removeLoading(state, payload: string) {
        const index = state.loadings.indexOf(payload)
        if (index > -1) state.loadings.splice(index, 1)
    },

    clearLoadings(state) {
        if (state.loadings.length) Vue.set(state, 'loadings', [])
    },

    setInitializationStep(state, payload: string | null) {
        Vue.set(state, 'initializationStep', payload)
    },

    setInitializationProgress(state, payload: number | null) {
        Vue.set(state, 'initializationProgress', payload)
    },

    setInitializationError(state, payload: string | null) {
        Vue.set(state, 'initializationError', payload)
    },

    resetInitialization(state) {
        Vue.set(state, 'initializationStep', null)
        Vue.set(state, 'initializationProgress', null)
        Vue.set(state, 'initializationError', null)
    },

    setAuthTokens(state, payload: { accessToken: string; refreshToken: string; username: string; source: string }) {
        Vue.set(state, 'accessToken', payload.accessToken)
        Vue.set(state, 'refreshToken', payload.refreshToken)
        Vue.set(state, 'username', payload.username)
        Vue.set(state, 'authSource', payload.source)
    },

    clearAuth(state) {
        Vue.set(state, 'accessToken', null)
        Vue.set(state, 'refreshToken', null)
        Vue.set(state, 'username', null)
        Vue.set(state, 'authSource', null)
    },

    setAuthInfo(
        state,
        payload: {
            loginRequired: boolean
            trusted: boolean
            availableSources: MoonrakerAuthSource[]
            defaultSource: MoonrakerAuthSource
        }
    ) {
        Vue.set(state, 'loginRequired', payload.loginRequired)
        Vue.set(state, 'isTrustedClient', payload.trusted)
        Vue.set(state, 'availableAuthSources', payload.availableSources)
        Vue.set(state, 'defaultAuthSource', payload.defaultSource)
        Vue.set(state, 'authInfoLoaded', true)
    },

    resetAuthInfo(state) {
        Vue.set(state, 'loginRequired', false)
        Vue.set(state, 'isTrustedClient', false)
        Vue.set(state, 'authInfoLoaded', false)
    },
} satisfies MutationTree<SocketState>
