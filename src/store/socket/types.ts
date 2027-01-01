/** Values to update in the state. The port is a string, if it was entered in a form or quoted in the config.json. */
export type SocketStateUpdate = Partial<Omit<SocketState, 'port'>> & { port?: number | string }

export interface SocketState {
    hostname: string
    port: number
    path: string
    protocol: string
    reconnectInterval: number
    isConnected: boolean
    isConnecting: boolean
    connectingFailed: boolean
    connectionFailedMessage: string | null
    loadings: string[]
    initializationStep: string | null
    initializationProgress: number | null
    initializationError: string | null
    connection_id: number | null
}
