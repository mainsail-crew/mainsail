import { Store } from 'vuex'
import _Vue from 'vue'
import { RootState } from '@/store/types'
import type { RPCMethods, RPCParams, RPCResult } from '@/types/moonraker'
import { JsonRpcSocket } from '@/plugins/jsonRpcSocket'

export class WebSocketClient {
    private readonly socket: JsonRpcSocket
    private readonly store: Store<RootState>

    constructor(options: WebSocketPluginOptions) {
        this.store = options.store
        this.socket = new JsonRpcSocket(
            {
                url: options.url,
                maxReconnects: options.maxReconnects ?? 5,
                reconnectInterval: options.reconnectInterval ?? 1000,
                heartbeatTimeout: 10000,
            },
            {
                onOpen: () => this.store.dispatch('socket/onOpen'),
                onReconnecting: () =>
                    this.store.dispatch('socket/setData', {
                        isConnected: false,
                        isConnecting: true,
                        connectingFailed: false,
                    }),
                onClose: (event) => this.store.dispatch('socket/onClose', event),
                onNotification: (notification) => this.store.dispatch('socket/onMessage', notification),
            }
        )

        // the browser may suspend or kill the connection in background tabs or on network changes
        document.addEventListener('visibilitychange', () => {
            if (document.visibilityState === 'visible') this.reconnectIfDisconnected()
        })
        window.addEventListener('online', () => this.reconnectIfDisconnected())
    }

    setUrl(url: string): void {
        this.socket.setUrl(url)
    }

    connect(): void {
        // JsonRpcSocket.connect() drops an open connection without onClose, so mark it as disconnected here
        this.store.dispatch('socket/setData', { isConnected: false, isConnecting: true, connectingFailed: false })
        this.socket.connect()
    }

    /** Connects again with the full number of reconnect attempts, e.g. after "try again" or a printer switch. */
    reconnect(): void {
        this.connect()
    }

    close(): void {
        this.socket.close()
    }

    private reconnectIfDisconnected(): void {
        if (!this.socket.reconnectIfDisconnected()) return

        this.store.dispatch('socket/setData', { isConnecting: true, connectingFailed: false })
    }

    request<M extends RPCMethods>(
        method: M,
        params?: RPCParams<M>,
        options: RequestOptions = {}
    ): Promise<RPCResult<M>> {
        const promise = this.socket.request(method, params, { timeout: options.timeout })
        if (options.loading) this.trackLoading(promise, options.loading)

        return promise
    }

    private trackLoading(request: Promise<unknown>, name: string): void {
        this.store.dispatch('socket/addLoading', { name })

        const remove = () => this.store.dispatch('socket/removeLoading', { name })
        request.then(remove, remove)
    }
}

export function WebSocketPlugin(Vue: typeof _Vue, options: WebSocketPluginOptions): void {
    const socket = new WebSocketClient(options)
    Vue.prototype.$socket = socket
    Vue.$socket = socket
}

export interface WebSocketPluginOptions {
    url: string
    maxReconnects?: number
    reconnectInterval?: number
    store: Store<RootState>
}

interface RequestOptions {
    loading?: string | null
    timeout?: number
}
