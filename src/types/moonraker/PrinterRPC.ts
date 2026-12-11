import type { KlipperPrinterObjectMap } from '@/types/klipper'

/**
 * Printer Administration RPC Interface
 *
 * These endpoints provide access to printer state and printer control.
 * Klippy must be connected to Moonraker to receive a successful response,
 * and in many cases Klippy must be in the `ready` state.
 *
 * Most of these endpoints are registered with Moonraker by Klipper, so requests
 * pass from the frontend through Moonraker directly to Klipper.
 *
 * @see https://moonraker.readthedocs.io/en/latest/external_api/printer/
 */
export interface PrinterRPC {
    /**
     * Get Klippy host information.
     * Returns information about the state of Klipper.
     */
    'printer.info': () => Promise<PrinterInfo>

    /**
     * Emergency stop.
     * Immediately halts the printer and puts it in a "shutdown" state.
     * Should be used to implement an "emergency stop" button and when a user enters `M112` in a console.
     */
    'printer.emergency_stop': () => Promise<'ok'>

    /**
     * Host restart.
     * Requests a Klipper "soft" restart. This will reload the Klippy application and configuration.
     * Connected MCUs will not be reset.
     */
    'printer.restart': () => Promise<'ok'>

    /**
     * Firmware restart.
     * Requests a complete Klipper restart. Both the Klippy application and connected MCUs will be reset.
     */
    'printer.firmware_restart': () => Promise<'ok'>

    /**
     * List loaded printer objects.
     * Can be used to determine if a specific object is available for query and/or subscription.
     */
    'printer.objects.list': () => Promise<{
        /** A list of Klipper printer objects currently loaded, e.g. `toolhead` or `gcode_macro START_PRINT` */
        objects: PrinterObjectName[]
    }>

    /**
     * Query printer object status.
     * Requested objects or attributes that don't exist are omitted from the response, no error is returned.
     *
     * @see https://www.klipper3d.org/Status_Reference.html
     */
    'printer.objects.query': (params: {
        /** The printer objects and attributes to query */
        objects: PrinterObjectsRequest
    }) => Promise<PrinterObjectsResponse>

    /**
     * Subscribe to printer object status updates.
     * A new request overrides a previous one, an empty `objects` object cancels the subscription.
     * Changes of subscribed objects are sent with the `notify_status_update` notification.
     * The response contains the current state, so it can be used to initialize the local state.
     *
     * Websocket and Unix Socket only.
     *
     * @see PrinterStatusUpdateNotification
     */
    'printer.objects.subscribe': (params: {
        /** The printer objects and attributes to subscribe to */
        objects: PrinterObjectsRequest
    }) => Promise<PrinterObjectsResponse>

    /**
     * Query endstops.
     * Returns the state of all registered endstops.
     */
    'printer.query_endstops.status': () => Promise<PrinterEndstopsStatus>

    /**
     * Run a gcode command.
     * Multiple commands may be executed by separating them with a newline (`\n`).
     * The request returns when the command or series of commands have completed,
     * or when the command results in an error.
     *
     * `M112` sent via this endpoint is queued behind all previous gcodes,
     * use `printer.emergency_stop` to halt the printer immediately.
     */
    'printer.gcode.script': (params: {
        /** A GCode command to run. Multiple commands may be specified, separated by a newline (`\n`). */
        script: string
    }) => Promise<'ok'>

    /**
     * Get GCode help.
     * Retrieves the descriptions of registered GCode commands, keyed by the command name.
     * Not all registered GCode commands have a description, so this list is not exhaustive.
     */
    'printer.gcode.help': () => Promise<Record<string, string>>

    /**
     * Start a print job.
     */
    'printer.print.start': (params: {
        /** The name of the gcode file to print. May be a path relative to the gcode folder. */
        filename: string
        /** Z-Mod: slot mapping for used tools. */
        tools?: string
    }) => Promise<'ok'>

    /**
     * Pause the current print job.
     */
    'printer.print.pause': () => Promise<'ok'>

    /**
     * Resume the current print job.
     */
    'printer.print.resume': () => Promise<'ok'>

    /**
     * Cancel the current print job.
     */
    'printer.print.cancel': () => Promise<'ok'>
}

/**
 * Klippy state.
 * - `ready`: Klippy has initialized and is ready for commands
 * - `startup`: Klippy is currently in its startup phase
 * - `error`: Klippy encountered an error during startup
 * - `shutdown`: Klippy is in the shutdown state (emergency stop or critical error during operation)
 */
export type KlippyState = 'ready' | 'startup' | 'shutdown' | 'error'

/** Response of `printer.info` */
export interface PrinterInfo {
    /** Klippy's current state */
    state: KlippyState
    /** A message describing Klippy's current state */
    state_message: string
    /** Hostname of the machine running Klippy */
    hostname: string
    /** Path on disk to the Klipper application */
    klipper_path: string
    /** Path on disk to the Python executable running Klippy */
    python_path: string
    /** The PID of the current Klippy process */
    process_id: number
    /** The UID of the user the Klippy process belongs to */
    user_id: number
    /** The GID of the group the Klippy process belongs to */
    group_id: number
    /** Path on disk to Klipper's log file */
    log_file: string
    /**
     * Path on disk to Klipper's configuration file.
     *
     * Note: The docs name this field `configfile`, but Klipper reports it as `config_file`.
     */
    config_file: string
    /** Version of the currently running instance of Klipper */
    software_version: string
    /** A brief description of the host machine's CPU */
    cpu_info: string
    /**
     * Name of the Klipper application.
     *
     * Note: Not documented and not reported by Klipper itself, only by forks like Kalico.
     */
    app?: string
}

/**
 * Name of a Klipper printer object, e.g. `toolhead` or `gcode_macro START_PRINT`.
 * Known names are suggested, other names (e.g. of unknown extensions) are allowed.
 */
// `string & {}` keeps the suggestions of the known names
export type PrinterObjectName = keyof KlipperPrinterObjectMap | (string & {})

/**
 * Printer objects to query or subscribe to.
 * The key is the name of a printer object, the value is a list of attributes or `null` for all attributes.
 * The attributes of known printer objects are checked against the Klipper types.
 */
export type PrinterObjectsRequest = {
    [K in keyof KlipperPrinterObjectMap]?: (keyof KlipperPrinterObjectMap[K] & string)[] | null
} & {
    [name: string]: string[] | null | undefined
}

/**
 * Status of printer objects, keyed by the object name.
 * The data is passed through from Klipper: Moonraker only returns the requested objects and attributes
 * and notify_status_update only contains the changed attributes, so all objects and attributes are optional.
 *
 * @see https://www.klipper3d.org/Status_Reference.html
 */
export type PrinterObjectsStatus = {
    [K in keyof KlipperPrinterObjectMap]?: Partial<KlipperPrinterObjectMap[K]>
} & {
    [name: string]: Record<string, unknown> | undefined
}

/** Response of `printer.objects.query` and `printer.objects.subscribe` */
export interface PrinterObjectsResponse {
    /** The time at which the status was received, according to Klipper's monotonic clock */
    eventtime: number
    /** The current state of the requested printer objects */
    status: PrinterObjectsStatus
}

/** The state of all registered endstops, keyed by the endstop name */
export type PrinterEndstopsStatus = Record<string, 'open' | 'TRIGGERED'>

/**
 * Payload of the `notify_status_update` notification (first parameter).
 * Contains the changes of subscribed printer objects since the last update, each value only contains
 * the changed fields. The second parameter (the eventtime of Klipper's monotonic clock) is not used.
 *
 * @see https://moonraker.readthedocs.io/en/latest/external_api/jsonrpc_notifications/#subscription-updates
 */
export type PrinterStatusUpdateNotification = PrinterObjectsStatus
