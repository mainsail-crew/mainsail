import { Module } from 'vuex'
import { ServerAuthorizationState } from '@/store/server/authorization/types'
import { actions } from '@/store/server/authorization/actions'
import { mutations } from '@/store/server/authorization/mutations'
import { RootState } from '@/store/types'

export const getDefaultState = (): ServerAuthorizationState => {
    return {
        users: [],
        currentUsername: null,
    }
}

// initial state
const state = getDefaultState()

export const authorization: Module<ServerAuthorizationState, RootState> = {
    namespaced: true,
    state,
    actions,
    mutations,
}
