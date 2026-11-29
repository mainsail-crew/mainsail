import Vue from 'vue'
import { MutationTree } from 'vuex'
import { SocketState } from '@/store/socket/types'

export const mutations: MutationTree<SocketState> = {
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

    setData(state, payload) {
        if ('socket' in payload) payload = payload.socket

        Object.entries(payload).forEach(([key, value]) => {
            Vue.set(state, key, value)
        })
    },

    addLoading(state, payload) {
        state.loadings.push(payload.name)
    },

    removeLoading(state, payload) {
        const index = state.loadings.indexOf(payload.name)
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
}
