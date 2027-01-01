import { getDefaultState, getDefaultUpdateResponse } from './index'
import Vue from 'vue'
import { MutationTree } from 'vuex'
import { ServerUpdateManagerState } from '@/store/server/updateManager/types'
import { appendMessage } from '@/store/server/updateManager/helpers'
import type { UpdateManagerResponseNotification } from '@/types/moonraker/UpdateManagerRPC'

export const mutations = {
    reset(state): void {
        Object.assign(state, getDefaultState())
    },

    setStatus(state, status: Omit<ServerUpdateManagerState, 'updateResponse'>): void {
        Object.assign(state, status)
    },

    addUpdateResponse(state, payload: UpdateManagerResponseNotification): void {
        const { complete, messages } = state.updateResponse
        const lastRun = messages[messages.length - 1]?.run ?? 0
        // Moonraker only runs one update at a time, so the next message after a completed update starts a new run.
        // The proc_id is not used, because it is a memory address and can be the same for two updates.
        const run = complete ? lastRun + 1 : lastRun

        Vue.set(state, 'updateResponse', {
            application: payload.application,
            complete: payload.complete,
            messages: appendMessage(messages, { run, date: new Date(), message: payload.message }),
        })
    },

    completeUpdateResponse(state): void {
        Vue.set(state, 'updateResponse', { ...state.updateResponse, complete: true })
    },

    resetUpdateResponse(state): void {
        Vue.set(state, 'updateResponse', getDefaultUpdateResponse())
    },
} satisfies MutationTree<ServerUpdateManagerState>
