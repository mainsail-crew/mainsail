/**
 * Server Administration RPC Interface
 *
 * These endpoints provide access to server status, data tracking, and administrative requests.
 *
 * @see https://moonraker.readthedocs.io/en/latest/external_api/server/
 */
export interface ServerRPC {
    /**
     * Query Moonraker server information.
     * Returns details about the server state, loaded components, and version info.
     */
    'server.info': () => Promise<{
        /** Reports if the Klippy unix domain socket is connected */
        klippy_connected: boolean
        /** Reports the current state of Klippy */
        klippy_state: 'ready' | 'startup' | 'shutdown' | 'error' | 'disconnected'
        /** A list of components that are currently loaded in Moonraker */
        components: string[]
        /** A list of components that failed to load in Moonraker */
        failed_components: string[]
        /** A list of directories that Moonraker has registered */
        registered_directories: string[]
        /** A list of warnings that Moonraker has generated */
        warnings: string[]
        /** The number of websocket connections that Moonraker is currently serving */
        websocket_count: number
        /** The full version of Moonraker that is currently running */
        moonraker_version: string
        /** The version of the Moonraker API in tuple format */
        api_version: [number, number, number]
        /** The version of the Moonraker API as string */
        api_version_string: string
    }>

    /**
     * Get the current Moonraker configuration.
     * Returns the full configuration including all components.
     */
    'server.config': () => Promise<{
        /** An object containing the full Moonraker configuration */
        config: Record<string, Record<string, unknown>>
        /** An object containing the original configuration as read from config files */
        orig: Record<string, Record<string, string>>
        /** An array of file objects describing the config files parsed */
        files: Array<{
            /** The name of the configuration file (relative path) */
            filename: string
            /** The config sections parsed from this file */
            sections: string[]
        }>
    }>

    /**
     * Request cached temperature data.
     * Returns the temperature history of all sensors, keyed by the full Klipper object name
     * (e.g. `extruder`, `temperature_sensor chamber`). Moonraker samples the values once per second,
     * so each array holds up to `[data_store] temperature_store_size` entries (oldest first).
     */
    'server.temperature_store': (params?: {
        /** When true, include temperature monitors (sensors that may report null values; default: false) */
        include_monitors?: boolean
    }) => Promise<TemperatureStore>

    /**
     * Request cached GCode responses.
     * Returns a FIFO queue of gcode messages with the oldest item at index 0.
     */
    'server.gcode_store': (params?: {
        /** Number of cached responses to return (default: all) */
        count?: number
    }) => Promise<{
        /** Array of cached gcode messages (FIFO, oldest first) */
        gcode_store: Array<{
            /** The GCode message */
            message: string
            /** Unix timestamp when message was received */
            time: number
            /** Message type: command (via API) or response (from Klippy) */
            type: 'command' | 'response'
        }>
    }>

    /**
     * Requests a manual rollover for log files registered with Moonraker's log management facility.
     * Currently limited to moonraker.log and klippy.log.
     */
    'server.logs.rollover': (params?: {
        /** The application for which the log should be rolled over. When omitted, all logs are rolled over. */
        application?: 'moonraker' | 'klipper'
    }) => Promise<{
        /** A list of application names successfully rolled over */
        rolled_over: string[]
        /** An object where fields are application names that failed, values are error messages */
        failed: Record<string, string>
    }>

    /**
     * Restart the Moonraker server.
     */
    'server.restart': () => Promise<'ok'>

    /**
     * Identify the client connection to Moonraker.
     * This should be called immediately after the websocket connection is established.
     */
    'server.connection.identify': (params: {
        /** The name of your client (e.g., 'Mainsail', 'Fluidd', 'KlipperScreen') */
        client_name: string
        /** The current version of the connected client */
        version: string
        /** Application type */
        type: 'web' | 'mobile' | 'desktop' | 'display' | 'bot' | 'agent' | 'other'
        /** The URL for your client's homepage */
        url: string
        /** Optional JWT for user authentication */
        access_token?: string
        /** Optional system API key for clients without user authentication */
        api_key?: string
    }) => Promise<{
        /** The connection's unique identifier */
        connection_id: number
    }>

    /**
     * Get the unique identifier for this websocket connection.
     * @deprecated Use server.connection.identify instead to retrieve the connection ID.
     */
    'server.websocket.id': () => Promise<{
        /** A unique identifier for this connection */
        websocket_id: number
    }>
}

/**
 * Cached history of a single temperature sensor.
 *
 * Note: The docs only show `temperatures`, `targets` and `powers` as numbers. Moonraker
 * (components/data_store.py) stores every field Klipper reports out of
 * `temperature`, `target`, `power` and `speed` and rounds the values with a null passthrough,
 * so every array may contain null values (e.g. monitors without a reading).
 */
export interface TemperatureStoreEntry {
    /** History of temperature measurements */
    temperatures: (number | null)[]
    /** History of temperature targets (heaters and temperature fans) */
    targets?: (number | null)[]
    /** History of power values (heaters, 0-1 PWM duty cycle) */
    powers?: (number | null)[]
    /** History of speed values (temperature fans, 0-1 PWM duty cycle) */
    speeds?: (number | null)[]
}

/** Result of `server.temperature_store`, keyed by the full Klipper object name */
export type TemperatureStore = Record<string, TemperatureStoreEntry>

/** Server status and capabilities returned by server.info. */
export type ServerInfo = Awaited<ReturnType<ServerRPC['server.info']>>

/** Single message from the server.gcode_store FIFO. */
export type GcodeStoreEntry = Awaited<ReturnType<ServerRPC['server.gcode_store']>>['gcode_store'][number]

/** Console message from notify_gcode_response. */
export type GcodeResponseNotification = string
