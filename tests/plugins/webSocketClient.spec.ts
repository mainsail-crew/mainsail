import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import type { Store } from 'vuex'
import type { RootState } from '@/store/types'
import type { JsonRpcSocketHandlers } from '@/plugins/jsonRpcSocket'

const socketConnect = vi.fn()
let handlers: JsonRpcSocketHandlers

vi.mock('@/plugins/jsonRpcSocket', () => ({
    JsonRpcSocket: class {
        connect = socketConnect
        constructor(_options: unknown, socketHandlers: JsonRpcSocketHandlers) {
            handlers = socketHandlers
        }
    },
    WebSocketClosedError: class extends Error {},
}))

describe('WebSocketClient', () => {
    it('marks an open connection as disconnected when connecting again', async () => {
        vi.stubGlobal('document', { addEventListener: vi.fn() })
        vi.stubGlobal('window', { addEventListener: vi.fn() })
        const { WebSocketClient } = await import('@/plugins/webSocketClient')
        const dispatch = vi.fn()
        const client = new WebSocketClient({ url: 'ws://printer', store: { dispatch } as unknown as Store<RootState> })

        client.reconnect()

        expect(dispatch).toHaveBeenCalledWith('socket/setData', {
            isConnected: false,
            isConnecting: true,
            connectingFailed: false,
        })
        expect(socketConnect).toHaveBeenCalledOnce()
        vi.unstubAllGlobals()
    })
})

describe('WebSocketClient prepareUrl', () => {
    const url = 'ws://printer/websocket'
    const consoleError = vi.fn()
    const restoreSession = vi.fn()

    const prepareUrl = async (options: { isLoginRequired: boolean; accessToken?: string }) => {
        const socket = { accessToken: options.accessToken ?? null }
        const dispatch = vi.fn(async (action: string) => {
            if (action === 'socket/restoreSession') {
                const restored = await restoreSession()
                if (restored) socket.accessToken = 'restored'
                return restored
            }
            if (action === 'socket/addOneshotToken') return socket.accessToken ? `${url}?token=oneshot` : url
        })
        const store = { dispatch, state: { socket }, getters: { 'socket/isLoginRequired': options.isLoginRequired } }
        const { WebSocketClient } = await import('@/plugins/webSocketClient')
        new WebSocketClient({ url, store: store as unknown as Store<RootState> })

        return handlers.prepareUrl?.(url)
    }

    beforeEach(() => {
        restoreSession.mockReset()
        consoleError.mockReset()
        vi.stubGlobal('document', { addEventListener: vi.fn() })
        vi.stubGlobal('window', { addEventListener: vi.fn(), console: { error: consoleError } })
    })

    afterEach(() => {
        vi.unstubAllGlobals()
    })

    it('restores the session on a trusted client', async () => {
        restoreSession.mockResolvedValue(true)

        await expect(prepareUrl({ isLoginRequired: false })).resolves.toBe(`${url}?token=oneshot`)
    })

    it('connects as trusted client without a valid session', async () => {
        restoreSession.mockResolvedValue(false)

        await expect(prepareUrl({ isLoginRequired: false })).resolves.toBe(url)
    })

    it('connects as trusted client if the session could not be checked', async () => {
        restoreSession.mockRejectedValue(new Error('404'))

        await expect(prepareUrl({ isLoginRequired: false })).resolves.toBe(url)
        expect(consoleError).toHaveBeenCalledOnce()
    })

    it('does not restore a session that is already active', async () => {
        await expect(prepareUrl({ isLoginRequired: false, accessToken: 'access' })).resolves.toBe(
            `${url}?token=oneshot`
        )
        expect(restoreSession).not.toHaveBeenCalled()
    })

    it('does not connect without a session if a login is required', async () => {
        restoreSession.mockResolvedValue(false)

        await expect(prepareUrl({ isLoginRequired: true })).resolves.toBeNull()
    })

    it('fails if a login is required and the session could not be checked', async () => {
        restoreSession.mockRejectedValue(new Error('Network Error'))

        await expect(prepareUrl({ isLoginRequired: true })).rejects.toThrow('Network Error')
    })
})
