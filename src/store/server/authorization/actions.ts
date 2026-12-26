import Vue from 'vue'
import { ActionTree } from 'vuex'
import { ServerAuthorizationState } from '@/store/server/authorization/types'
import { RootState } from '@/store/types'
import type { mutations } from '@/store/server/authorization/mutations'
import type { AccessUserNotification } from '@/types/moonraker/AccessRPC'

const LOG_PREFIX = '[Server][Authorization]'
const logError = (...args: unknown[]) => window.console.error(LOG_PREFIX, ...args)

export const actions = {
    reset({ commit }): void {
        commit('reset')
    },

    async loadUsers({ commit }): Promise<void> {
        const [{ users }, currentUser] = await Promise.all([
            Vue.$socket.request('access.users.list'),
            Vue.$socket.request('access.get_user'),
        ])

        commit('setUsers', users)
        commit('setCurrentUsername', currentUser.username)
    },

    /** The list is updated by the notify_user_created notification */
    async createUser(_, payload: { username: string; password: string }): Promise<void> {
        await Vue.$socket.request('access.post_user', { ...payload, source: 'moonraker' })
    },

    async notifyUserCreated({ dispatch }): Promise<void> {
        try {
            // Moonraker only sends the username, so the list has to be loaded again to get the other values
            await dispatch('loadUsers')
        } catch (error) {
            logError('Failed to load the users:', error)
        }
    },

    notifyUserDeleted({ commit }, payload: AccessUserNotification): void {
        commit('removeUser', payload.username)
    },
} satisfies ActionTree<ServerAuthorizationState, RootState, typeof mutations>
