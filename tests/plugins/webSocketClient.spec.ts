import { describe, expect, it, vi } from 'vitest'
import type { Store } from 'vuex'
import type { RootState } from '@/store/types'

const socketConnect = vi.fn()

vi.mock('@/plugins/jsonRpcSocket', () => ({
    JsonRpcSocket: class {
        connect = socketConnect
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
