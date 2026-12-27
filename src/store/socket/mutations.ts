import Vue from 'vue'
import { MutationTree } from 'vuex'
import { SocketState, SocketStateUpdate } from '@/store/socket/types'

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
} satisfies MutationTree<SocketState>
