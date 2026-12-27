import { describe, expect, it, vi } from 'vitest'
import type { Store } from 'vuex'
import { AxiosError, type AxiosResponse, type InternalAxiosRequestConfig } from 'axios'
import { HttpClient } from '@/plugins/httpClient'
import type { RootState } from '@/store/types'

const httpError = (status: number, config?: InternalAxiosRequestConfig) =>
    new AxiosError(`Status ${status}`, undefined, config, undefined, { status } as AxiosResponse)

describe('HttpClient', () => {
    it.each([
        ['/server/info', 'https://printer:7125/server/info'],
        ['//printer:7125/server/files/config/a.json', 'https://printer:7125/server/files/config/a.json'],
        ['http://printer/server/info', 'http://printer/server/info'],
    ])('sends a request for %s with the access token to %s', async (url, expected) => {
        const store = {
            state: { socket: { accessToken: 'access', protocol: 'wss' } },
            getters: { 'socket/getUrl': '//printer:7125' },
        } as unknown as Store<RootState>
        const adapter = vi.fn(async (config: InternalAxiosRequestConfig) => ({
            data: {},
            status: 200,
            statusText: 'OK',
            headers: {},
            config,
        }))

        await new HttpClient({ store }).get(url, { adapter })

        const config = adapter.mock.calls[0][0]
        expect(config.url).toBe(expected)
        expect(config.headers.get('Authorization')).toBe('Bearer access')
    })

    it('does not use the session of the current printer with skipSession', async () => {
        const dispatch = vi.fn()
        const store = {
            state: { socket: { accessToken: 'access', refreshToken: 'refresh' } },
            dispatch,
        } as unknown as Store<RootState>
        const adapter = vi.fn((config: InternalAxiosRequestConfig) => Promise.reject(httpError(401, config)))

        const request = new HttpClient({ store }).get('//other/access/oneshot_token', {
            adapter,
            headers: { Authorization: 'Bearer other' },
            skipSession: true,
        })
        await expect(request).rejects.toThrow('Status 401')

        expect(adapter.mock.calls[0][0].headers.get('Authorization')).toBe('Bearer other')
        expect(dispatch).not.toHaveBeenCalled()
    })

    it.each([
        { name: 'ends the session if Moonraker rejects the refresh token', error: httpError(401), ended: true },
        { name: 'keeps the session after a network error', error: new AxiosError('Network Error'), ended: false },
        { name: 'keeps the session after a 502 of the web server', error: httpError(502), ended: false },
    ])('$name', async ({ error, ended }) => {
        const commit = vi.fn()
        const store = {
            state: { socket: { accessToken: 'expired', refreshToken: 'refresh' } },
            getters: { 'socket/getUrl': '//printer' },
            commit,
            dispatch: vi.fn().mockRejectedValue(error),
        } as unknown as Store<RootState>
        const adapter = (config: InternalAxiosRequestConfig) => Promise.reject(httpError(401, config))

        await expect(new HttpClient({ store }).get('/server/info', { adapter })).rejects.toThrow(error.message)

        if (ended) expect(commit).toHaveBeenCalledWith('socket/clearAuth')
        else expect(commit).not.toHaveBeenCalled()
    })
})
