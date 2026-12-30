/**
 * Moonraker JSON-RPC Interface
 *
 * This interface defines all available RPC methods for the Moonraker API.
 * Each method is strictly typed with its parameters and return type.
 *
 * The structure mirrors the Moonraker documentation, where each documentation
 * page has its own corresponding TypeScript file:
 * - AccessRPC.ts      → https://moonraker.readthedocs.io/en/latest/external_api/authorization/
 * - ServerRPC.ts      → https://moonraker.readthedocs.io/en/latest/external_api/server/
 * - PrinterRPC.ts     → https://moonraker.readthedocs.io/en/latest/external_api/printer/
 * - MachineRPC.ts     → https://moonraker.readthedocs.io/en/latest/external_api/machine/
 * - FileManagerRPC.ts → https://moonraker.readthedocs.io/en/latest/external_api/file_manager/
 * - DevicesRPC.ts     → https://moonraker.readthedocs.io/en/latest/external_api/devices/
 * - SpoolmanRPC.ts    → https://moonraker.readthedocs.io/en/latest/external_api/integrations/#spoolman
 *   (the integrations page covers several unrelated components, so it is split per component)
 * - TimelapseRPC.ts   → https://github.com/mainsail-crew/moonraker-timelapse (third-party component, no docs)
 * - UpdateManagerRPC.ts → https://moonraker.readthedocs.io/en/latest/external_api/update_manager/
 * - etc.
 *
 * To add a new method:
 * 1. Find or create the appropriate RPC interface file matching the Moonraker docs section
 * 2. Add the method signature with JSDoc comments
 * 3. Define the parameter type (use empty parameter list `()` for methods without parameters)
 * 4. Define the return type wrapped in Promise<>
 * 5. Import and extend the interface in this file
 *
 * @see https://moonraker.readthedocs.io/en/latest/external_api/
 *
 * @example
 * 'method.name': (params: { param1: string }) => Promise<{ result: boolean }>
 * 'method.without.params': () => Promise<{ data: string[] }>
 */

import type { AccessRPC } from './AccessRPC'
import type { AnnouncementsRPC } from './AnnouncementsRPC'
import type { DatabaseRPC } from './DatabaseRPC'
import type { DevicesRPC } from './DevicesRPC'
import type { FileManagerRPC } from './FileManagerRPC'
import type { HistoryRPC } from './HistoryRPC'
import type { JobQueueRPC } from './JobQueueRPC'
import type { MachineRPC } from './MachineRPC'
import type { PrinterRPC } from './PrinterRPC'
import type { ServerRPC } from './ServerRPC'
import type { SpoolmanRPC } from './SpoolmanRPC'
import type { TimelapseRPC } from './TimelapseRPC'
import type { UpdateManagerRPC } from './UpdateManagerRPC'
import type { WebcamRPC } from './WebcamRPC'

/**
 * Combined Moonraker RPC Interface containing all method categories.
 */
export interface MoonrakerRPCInterface
    extends
        AccessRPC,
        AnnouncementsRPC,
        DatabaseRPC,
        DevicesRPC,
        FileManagerRPC,
        HistoryRPC,
        JobQueueRPC,
        MachineRPC,
        PrinterRPC,
        ServerRPC,
        SpoolmanRPC,
        TimelapseRPC,
        UpdateManagerRPC,
        WebcamRPC {}

/**
 * Union type of all available RPC method names.
 * This is used to strictly type the method parameter in `$socket.request()`.
 */
export type RPCMethods = keyof MoonrakerRPCInterface

/**
 * Helper type to extract parameters from an RPC method.
 * Returns `undefined` for methods without parameters.
 */
export type RPCParams<M extends RPCMethods> =
    Parameters<MoonrakerRPCInterface[M]> extends [] ? undefined : Parameters<MoonrakerRPCInterface[M]>[0]

/**
 * Helper type to extract the return type from an RPC method.
 */
export type RPCResult<M extends RPCMethods> = Awaited<ReturnType<MoonrakerRPCInterface[M]>>

/**
 * JSON-RPC 2.0 Error Object
 * @see https://moonraker.readthedocs.io/en/latest/external_api/introduction/#json-rpc-api-overview
 */
export interface JsonRpcError {
    code: number
    message: string
}

/**
 * Helper function to check if an object is a valid JSON-RPC error.
 * @param err
 */
export const isJsonRpcError = (err: unknown): err is JsonRpcError =>
    typeof err === 'object' &&
    err !== null &&
    'code' in err &&
    typeof (err as Record<string, unknown>).code === 'number' &&
    'message' in err &&
    typeof (err as Record<string, unknown>).message === 'string'

/**
 * JSON-RPC 2.0 Response Object
 * @see https://moonraker.readthedocs.io/en/latest/external_api/introduction/#json-rpc-api-overview
 */
export interface JsonRpcResponse {
    jsonrpc: '2.0'
    id?: number
    result?: unknown
    error?: JsonRpcError
}

/**
 * JSON-RPC 2.0 error code "Method not found".
 * Moonraker returns it for methods that the running version does not know (e.g. endpoints of newer versions).
 */
export const JSON_RPC_METHOD_NOT_FOUND = -32601

/**
 * Moonraker returns JSON-RPC -32601 ("Method not found") when the requested namespace does not exist.
 * This is expected on a fresh installation to seed defaults. All other errors propagate.
 */
export const NAMESPACE_NOT_FOUND = JSON_RPC_METHOD_NOT_FOUND

/**
 * Moonraker answers server.files.metadata with HTTP 404 when it has no metadata for the requested file
 * (e.g. the file was not scanned yet or was deleted meanwhile). Over the WebSocket, Moonraker maps
 * HTTP 404 to JSON-RPC -32601 ("Method not found").
 */
export const METADATA_NOT_AVAILABLE = JSON_RPC_METHOD_NOT_FOUND

/**
 * Moonraker returns 503 for requests to Klipper, while Klippy isn't connected. Pending requests are also
 * rejected with it, when Klippy disconnects.
 */
export const KLIPPY_UNAVAILABLE = 503
