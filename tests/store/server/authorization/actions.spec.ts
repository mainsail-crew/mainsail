import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import Vue from 'vue'
import Vuex, { Store } from 'vuex'
import { authorization, getDefaultState } from '@/store/server/authorization'
import type { ServerAuthorizationState } from '@/store/server/authorization/types'
import type { AccessUser } from '@/types/moonraker/AccessRPC'

Vue.use(Vuex)

const user = (username: string): AccessUser => ({ username, source: 'moonraker', created_on: 1 })

let users: AccessUser[]
const request = vi.fn(async (method: string) => {
    if (method === 'access.users.list') return { users: [...users] }
    if (method === 'access.get_user') return user('_TRUSTED_USER_')
    throw { code: -32601, message: `Method not found: ${method}` }
})

const createStore = () =>
    new Store({
        modules: {
            authorization: { ...authorization, state: getDefaultState() },
        },
    })

const usernames = (store: Store<unknown>) =>
    (store.state as { authorization: ServerAuthorizationState }).authorization.users.map(({ username }) => username)

describe('server/authorization/actions', () => {
    const originalSocket = Vue.$socket

    beforeEach(() => {
        users = [user('stefan')]
        Vue.$socket = { request } as unknown as typeof Vue.$socket
    })

    afterEach(() => {
        Vue.$socket = originalSocket
    })

    it('adds a user that was created by another client', async () => {
        const store = createStore()
        await store.dispatch('authorization/loadUsers')
        users.push(user('anna'))

        await store.dispatch('authorization/notifyUserCreated')

        expect(usernames(store)).toEqual(['stefan', 'anna'])
    })

    it('removes a deleted user', async () => {
        const store = createStore()
        users.push(user('anna'))
        await store.dispatch('authorization/loadUsers')

        await store.dispatch('authorization/notifyUserDeleted', { username: 'anna' })

        expect(usernames(store)).toEqual(['stefan'])
    })
})
