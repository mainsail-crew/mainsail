import Vue from 'vue'
import { MutationTree } from 'vuex'
import { getDefaultState } from './index'
import { ServerAuthorizationState } from '@/store/server/authorization/types'
import type { AccessUser } from '@/types/moonraker/AccessRPC'

export const mutations = {
    reset(state): void {
        Object.assign(state, getDefaultState())
    },

    setUsers(state, users: AccessUser[]): void {
        Vue.set(state, 'users', users)
    },

    removeUser(state, username: string): void {
        Vue.set(
            state,
            'users',
            state.users.filter((user) => user.username !== username)
        )
    },

    setCurrentUsername(state, username: string | null): void {
        Vue.set(state, 'currentUsername', username)
    },

    setCreatedUsername(state, username: string | null): void {
        Vue.set(state, 'createdUsername', username)
    },

    setLoginBecameRequired(state, required: boolean): void {
        Vue.set(state, 'loginBecameRequired', required)
    },
} satisfies MutationTree<ServerAuthorizationState>
