import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import Vue from 'vue'
import Vuex, { Store } from 'vuex'
import { AxiosError, type AxiosResponse } from 'axios'
import { actions } from '@/store/socket/actions'
import { getters } from '@/store/socket/getters'
import { mutations } from '@/store/socket/mutations'
import type { SocketState } from '@/store/socket/types'

vi.mock('@/plugins/i18n', () => ({ default: { t: (key: string) => key, te: () => false } }))

Vue.use(Vuex)

const get = vi.fn()

const createStore = () =>
    new Store({
        modules: {
            socket: {
                namespaced: true,
                state: {
                    accessToken: null,
                    loginRequired: false,
                    isTrustedClient: false,
                    authInfoLoaded: false,
                } as SocketState,
                getters,
                actions,
                mutations,
            },
        },
    })

const httpError = (status: number) =>
    new AxiosError('Request failed', undefined, undefined, undefined, { status } as AxiosResponse)

describe('socket/fetchAuthInfo', () => {
    const originalHttp = Vue.$http

    beforeEach(() => {
        get.mockReset()
        Vue.$http = { get } as unknown as typeof Vue.$http
    })

    afterEach(() => {
        Vue.$http = originalHttp
    })

    it.each([
        { trusted: true, login_required: false, expected: false },
        { trusted: false, login_required: false, expected: true },
        { trusted: true, login_required: true, expected: true },
    ])(
        'sets isLoginRequired to $expected for trusted: $trusted, login_required: $login_required',
        async ({ trusted, login_required, expected }) => {
            get.mockResolvedValue({
                data: { trusted, login_required, available_sources: ['moonraker'], default_source: 'moonraker' },
            })
            const store = createStore()

            await store.dispatch('socket/fetchAuthInfo')

            expect(store.getters['socket/isLoginRequired']).toBe(expected)
        }
    )

    it('needs no login if Moonraker has no authorization', async () => {
        get.mockRejectedValue(httpError(404))
        const store = createStore()

        await store.dispatch('socket/fetchAuthInfo')

        expect(store.getters['socket/isLoginRequired']).toBe(false)
    })

    it('fails without asking for a login if the web server answers with the index.html', async () => {
        get.mockResolvedValue({ data: '<!DOCTYPE html><html></html>' })
        const store = createStore()

        await expect(store.dispatch('socket/fetchAuthInfo')).rejects.toThrow('/access/info')

        expect(store.getters['socket/isLoginRequired']).toBe(false)
    })

    it('fails without asking for a login if Moonraker is not running', async () => {
        get.mockRejectedValue(httpError(502))
        const store = createStore()

        await expect(store.dispatch('socket/fetchAuthInfo')).rejects.toThrow('Request failed')

        expect(store.getters['socket/isLoginRequired']).toBe(false)
    })
})

describe('socket/addOneshotToken', () => {
    const originalHttp = Vue.$http

    beforeEach(() => {
        get.mockReset()
        get.mockResolvedValue({ data: 'A+B' })
        Vue.$http = { get } as unknown as typeof Vue.$http
    })

    afterEach(() => {
        Vue.$http = originalHttp
    })

    it('returns the plain url without a login', async () => {
        const store = createStore()

        await expect(store.dispatch('socket/addOneshotToken', '//printer/file')).resolves.toBe('//printer/file')
        expect(get).not.toHaveBeenCalled()
    })

    it.each([
        ['//printer/file', '//printer/file?token=A%2BB'],
        ['//printer/file?t=1', '//printer/file?t=1&token=A%2BB'],
    ])('adds the token to %s', async (url, expected) => {
        const store = createStore()
        store.commit('socket/setAuthTokens', { accessToken: 'access', refreshToken: 'refresh' })

        await expect(store.dispatch('socket/addOneshotToken', url)).resolves.toBe(expected)
        expect(get).toHaveBeenCalledWith('/access/oneshot_token')
    })
})

describe('socket/restoreSession', () => {
    const originalHttp = Vue.$http
    const originalStorage = Vue.$refreshTokenStorage
    const post = vi.fn()
    const remove = vi.fn()

    beforeEach(() => {
        post.mockReset()
        remove.mockReset()
        Vue.$http = { post } as unknown as typeof Vue.$http
        Vue.$refreshTokenStorage = {
            getRefreshToken: () => 'refresh',
            remove,
        } as unknown as typeof Vue.$refreshTokenStorage
    })

    afterEach(() => {
        Vue.$http = originalHttp
        Vue.$refreshTokenStorage = originalStorage
    })

    it('removes the stored token if Moonraker rejects it', async () => {
        post.mockRejectedValue(httpError(401))

        await expect(createStore().dispatch('socket/restoreSession')).resolves.toBe(false)
        expect(remove).toHaveBeenCalledOnce()
    })

    it.each([
        ['a network error', new AxiosError('Network Error')],
        ['a 502 of the web server', httpError(502)],
    ])('keeps the stored token after %s', async (_, error) => {
        post.mockRejectedValue(error)

        await expect(createStore().dispatch('socket/restoreSession')).rejects.toBe(error)
        expect(remove).not.toHaveBeenCalled()
    })
})

describe('socket/requireLogin', () => {
    const originalSocket = Vue.$socket

    afterEach(() => {
        Vue.$socket = originalSocket
    })

    it.each([null, 'access'])('closes the connection and shows the login dialog (access token: %s)', async (token) => {
        const close = vi.fn()
        Vue.$socket = { close } as unknown as typeof Vue.$socket
        const store = createStore()
        store.commit('socket/setAuthInfo', { loginRequired: false, trusted: true })
        store.commit('socket/setAuthTokens', { accessToken: token, refreshToken: token })
        expect(store.getters['socket/isLoginRequired']).toBe(false)

        await store.dispatch('socket/requireLogin')

        expect(close).toHaveBeenCalledOnce()
        expect(store.getters['socket/isLoginRequired']).toBe(true)
    })
})

describe('socket/notifyUserLoggedOut', () => {
    const originalSocket = Vue.$socket
    const originalStorage = Vue.$refreshTokenStorage
    const reconnect = vi.fn()
    const remove = vi.fn()
    let storedUsername: string

    const createLoggedInStore = () => {
        const store = createStore()
        store.commit('socket/setAuthTokens', {
            accessToken: 'access',
            refreshToken: 'refresh',
            username: 'stefan',
            source: 'moonraker',
        })

        return store
    }

    const socketState = (store: Store<unknown>) => (store.state as { socket: SocketState }).socket

    beforeEach(() => {
        reconnect.mockReset()
        remove.mockReset()
        storedUsername = 'stefan'
        Vue.$socket = { reconnect } as unknown as typeof Vue.$socket
        Vue.$refreshTokenStorage = {
            get: () => ({ username: storedUsername }),
            remove,
        } as unknown as typeof Vue.$refreshTokenStorage
    })

    afterEach(() => {
        Vue.$socket = originalSocket
        Vue.$refreshTokenStorage = originalStorage
    })

    it('ends the session and reconnects if the user of this client logged out', async () => {
        const store = createLoggedInStore()

        await store.dispatch('socket/notifyUserLoggedOut', { username: 'stefan' })

        expect(socketState(store)).toMatchObject({ accessToken: null, refreshToken: null, username: null })
        expect(remove).toHaveBeenCalledOnce()
        expect(reconnect).toHaveBeenCalledOnce()
    })

    it('keeps the session if another user logged out', async () => {
        const store = createLoggedInStore()

        await store.dispatch('socket/notifyUserLoggedOut', { username: 'anna' })

        expect(socketState(store).accessToken).toBe('access')
        expect(remove).not.toHaveBeenCalled()
        expect(reconnect).not.toHaveBeenCalled()
    })

    it('keeps the stored token of another user', async () => {
        storedUsername = 'anna'
        const store = createLoggedInStore()

        await store.dispatch('socket/notifyUserLoggedOut', { username: 'stefan' })

        expect(remove).not.toHaveBeenCalled()
        expect(reconnect).toHaveBeenCalledOnce()
    })
})
