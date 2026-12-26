import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import Vue from 'vue'
import Vuex, { Store } from 'vuex'
import { authorization, getDefaultState } from '@/store/server/authorization'
import type { ServerAuthorizationState } from '@/store/server/authorization/types'
import type { AccessUser } from '@/types/moonraker/AccessRPC'

Vue.use(Vuex)

const user = (username: string): AccessUser => ({ username, source: 'moonraker', created_on: 1 })

let users: AccessUser[]
let loginRequired: boolean
const fetchAuthInfo = vi.fn()
const windowStub = { console: { error: vi.fn() } }
const reconnect = vi.fn()
const request = vi.fn(async (method: string, params?: { username: string }) => {
    if (method === 'access.users.list') return { users: [...users] }
    if (method === 'access.get_user') return user('_TRUSTED_USER_')
    if (method === 'access.post_user' && params) {
        if (users.some(({ username }) => username === params.username)) throw { code: 400, message: 'already exists' }
        users.push(user(params.username))
        return
    }
    throw { code: -32601, message: `Method not found: ${method}` }
})

const createStore = () =>
    new Store({
        modules: {
            authorization: { ...authorization, state: getDefaultState() },
            socket: {
                namespaced: true,
                state: { isLoginRequired: false },
                getters: { isLoginRequired: (state) => state.isLoginRequired },
                mutations: {
                    setLoginRequired: (state, value: boolean) => (state.isLoginRequired = value),
                },
                actions: {
                    async fetchAuthInfo({ commit }) {
                        await fetchAuthInfo()
                        commit('setLoginRequired', loginRequired)
                    },
                },
            },
        },
    })

const usernames = (store: Store<unknown>) =>
    (store.state as { authorization: ServerAuthorizationState }).authorization.users.map(({ username }) => username)

describe('server/authorization/actions', () => {
    const originalSocket = Vue.$socket

    beforeEach(() => {
        users = [user('stefan')]
        loginRequired = false
        fetchAuthInfo.mockReset()
        reconnect.mockReset()
        windowStub.console.error.mockClear()
        vi.stubGlobal('window', windowStub)
        Vue.$socket = { request, reconnect } as unknown as typeof Vue.$socket
    })

    afterEach(() => {
        Vue.$socket = originalSocket
        vi.unstubAllGlobals()
    })

    it('adds a user that was created by another client', async () => {
        const store = createStore()
        await store.dispatch('authorization/loadUsers')
        users.push(user('anna'))

        await store.dispatch('authorization/notifyUserCreated', { username: 'anna' })

        expect(usernames(store)).toEqual(['stefan', 'anna'])
        expect(store.getters['authorization/isLoginPromptVisible']).toBe(false)
        expect(reconnect).not.toHaveBeenCalled()
    })

    it('shows the login prompt in the client that created the user, until the user is logged in', async () => {
        const store = createStore()
        loginRequired = true

        await store.dispatch('authorization/createUser', { username: 'anna', password: 'pw' })
        await store.dispatch('authorization/notifyUserCreated', { username: 'anna' })
        expect(store.getters['authorization/isLoginPromptVisible']).toBe(true)
        expect(reconnect).not.toHaveBeenCalled()

        store.commit('socket/setLoginRequired', false)
        expect(store.getters['authorization/isLoginPromptVisible']).toBe(false)
    })

    it('reconnects without a prompt if another client created the user', async () => {
        const store = createStore()
        loginRequired = true

        // a failed attempt doesn't count as created by this client
        await expect(
            store.dispatch('authorization/createUser', { username: 'stefan', password: 'pw' })
        ).rejects.toMatchObject({ code: 400 })
        await store.dispatch('authorization/notifyUserCreated', { username: 'stefan' })

        expect(store.getters['authorization/isLoginPromptVisible']).toBe(false)
        expect(reconnect).toHaveBeenCalledOnce()
    })

    it('updates the list even if the login check fails', async () => {
        fetchAuthInfo.mockRejectedValue(new Error('Network Error'))
        const store = createStore()

        await store.dispatch('authorization/notifyUserCreated', { username: 'anna' })
        expect(usernames(store)).toEqual(['stefan'])

        expect(windowStub.console.error).toHaveBeenCalledOnce()
        expect(store.getters['authorization/isLoginPromptVisible']).toBe(false)
    })

    it('removes a deleted user', async () => {
        const store = createStore()
        users.push(user('anna'))
        await store.dispatch('authorization/loadUsers')

        await store.dispatch('authorization/notifyUserDeleted', { username: 'anna' })

        expect(usernames(store)).toEqual(['stefan'])
    })
})
