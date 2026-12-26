import { getDefaultState, getDefaultUpdateResponse } from './index'
import Vue from 'vue'
import { MutationTree } from 'vuex'
import { ServerUpdateManagerState } from '@/store/server/updateManager/types'
import { appendMessage } from '@/store/server/updateManager/helpers'
import type { UpdateManagerResponseNotification } from '@/types/moonraker/UpdateManagerRPC'

export const mutations: MutationTree<ServerUpdateManagerState> = {
    reset(state): void {
        Object.assign(state, getDefaultState())
    },

    setStatus(state, status: Omit<ServerUpdateManagerState, 'updateResponse'>): void {
        Object.assign(state, status)
    },

    addUpdateResponse(state, payload: UpdateManagerResponseNotification): void {
        Vue.set(state, 'updateResponse', {
            application: payload.application,
            complete: payload.complete,
            messages: appendMessage(state.updateResponse.messages, {
                application: payload.application,
                date: new Date(),
                message: payload.message,
            }),
        })
    },

    completeUpdateResponse(state): void {
        Vue.set(state, 'updateResponse', { ...state.updateResponse, complete: true })
    },

    resetUpdateResponse(state): void {
        Vue.set(state, 'updateResponse', getDefaultUpdateResponse())
    },
}
