import { Module } from 'vuex'
import { ServerAuthorizationState } from '@/store/server/authorization/types'
import { actions } from '@/store/server/authorization/actions'
import { mutations } from '@/store/server/authorization/mutations'
import { getters } from '@/store/server/authorization/getters'
import { RootState } from '@/store/types'

export const getDefaultState = (): ServerAuthorizationState => {
    return {
        users: [],
        currentUsername: null,
        createdUsername: null,
        loginBecameRequired: false,
    }
}

// initial state
const state = getDefaultState()

export const authorization: Module<ServerAuthorizationState, RootState> = {
    namespaced: true,
    state,
    getters,
    actions,
    mutations,
}
