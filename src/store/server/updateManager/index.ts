import { Module } from 'vuex'
import { ServerUpdateManagerState, ServerUpdateManagerStateUpdateResponse } from '@/store/server/updateManager/types'
import { RootState } from '@/store/types'
import { actions } from '@/store/server/updateManager/actions'
import { mutations } from '@/store/server/updateManager/mutations'
import { getters } from '@/store/server/updateManager/getters'
import { getDefaultSystem } from '@/store/server/updateManager/helpers'

export const getDefaultUpdateResponse = (): ServerUpdateManagerStateUpdateResponse => ({
    application: '',
    complete: true,
    messages: [],
})

export const getDefaultState = (): ServerUpdateManagerState => {
    return {
        busy: false,
        github_rate_limit: null,
        github_requests_remaining: null,
        github_limit_reset_time: null,
        software: [],
        system: getDefaultSystem(),
        updateResponse: getDefaultUpdateResponse(),
    }
}

// initial state
const state = getDefaultState()

export const updateManager: Module<ServerUpdateManagerState, RootState> = {
    namespaced: true,
    state,
    getters,
    actions,
    mutations,
}
