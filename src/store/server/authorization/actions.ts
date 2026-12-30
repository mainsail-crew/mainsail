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
    async createUser({ commit }, payload: { username: string; password: string }): Promise<void> {
        // set before the request, because the notification could arrive before the response
        commit('setCreatedUsername', payload.username)

        try {
            await Vue.$socket.request('access.post_user', { ...payload, source: 'moonraker' })
        } catch (error) {
            commit('setCreatedUsername', null)
            throw error
        }
    },

    /**
     * With force_logins, Moonraker stops trusting clients as soon as the first user exists. The open websocket
     * keeps working, but all HTTP requests fail until the user logs in.
     * The client that created the user gets a prompt, all others are sent to the login dialog immediately.
     */
    async checkLoginRequired({ commit, dispatch, rootGetters, state }, createdUsername: string): Promise<void> {
        await dispatch('socket/fetchAuthInfo', undefined, { root: true })
        if (!rootGetters['socket/isLoginRequired']) return

        if (state.createdUsername === createdUsername) {
            commit('setLoginBecameRequired', true)
            return
        }

        Vue.$socket.reconnect()
    },

    async notifyUserCreated({ dispatch }, payload: AccessUserNotification): Promise<void> {
        try {
            // Moonraker only sends the username, so the list has to be loaded again to get the other values
            await dispatch('loadUsers')
        } catch (error) {
            logError('Failed to load the users:', error)
        }

        try {
            // has to be the last step, because it may close the connection
            await dispatch('checkLoginRequired', payload.username)
        } catch (error) {
            logError('Failed to check if a login is required:', error)
        }
    },

    notifyUserDeleted({ commit }, payload: AccessUserNotification): void {
        commit('removeUser', payload.username)
    },
} satisfies ActionTree<ServerAuthorizationState, RootState, typeof mutations>
