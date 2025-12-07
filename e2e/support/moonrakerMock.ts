import type { Page, WebSocketRoute } from '@playwright/test'
import type { JsonRpcResponse, RPCMethods } from '@/types/moonraker'
import type {
    PrinterObjectsRequest,
    PrinterObjectsResponse,
    PrinterObjectsStatus,
    PrinterStatusUpdateNotification,
} from '@/types/moonraker/PrinterRPC'
import type { ProcStatUpdateNotification } from '@/types/moonraker/MachineRPC'
import { JSON_RPC_METHOD_NOT_FOUND } from '@/types/moonraker'
import { defaultPrinterObjects, defaultResponses, type MockResponse, type MockResponses } from './moonrakerDefaults'
import { MoonrakerDatabase } from './moonrakerDatabase'
import { MoonrakerError } from './moonrakerError'

/** Moonraker sends its process statistics every second. Without any message, Mainsail reconnects after 10 seconds. */
const PROC_STAT_INTERVAL = 1000

interface JsonRpcRequest {
    id: number
    method: string
    params?: unknown
}

/** Params of the notifications, that are used in the tests. Add missing ones here. */
interface MockNotifications {
    notify_status_update: [status: PrinterStatusUpdateNotification, eventtime: number]
    notify_gcode_response: [message: string]
    notify_klippy_ready: []
    notify_klippy_shutdown: []
    notify_klippy_disconnected: []
    notify_proc_stat_update: [stats: Partial<ProcStatUpdateNotification>]
}

/** Answers the requests of Mainsail like Moonraker with a ready printer. */
export class MoonrakerMock {
    readonly database = new MoonrakerDatabase()
    private readonly responses: MockResponses = {
        ...defaultResponses,
        'server.database.list': () => this.database.list(),
        'server.database.get_item': (params) => this.database.getItem(params),
        'server.database.post_item': (params) => this.database.postItem(params),
        'server.database.delete_item': (params) => this.database.deleteItem(params),
        'printer.objects.list': () => ({ objects: Object.keys(this.printerObjects) }),
        'printer.objects.query': ({ objects }) => this.queryPrinterObjects(objects),
        'printer.objects.subscribe': ({ objects }) => this.queryPrinterObjects(objects),
    }
    private printerObjects = defaultPrinterObjects
    private connection: WebSocketRoute | null = null
    private procStatTimer: ReturnType<typeof setInterval> | undefined
    private isRunning = true

    constructor(private readonly page: Page) {}

    /** Has to be called before the page is opened. */
    async install(): Promise<void> {
        this.page.once('close', () => this.setConnection(null))
        await this.page.routeWebSocket(/\/websocket$/, (connection) => this.onConnection(connection))

        // Without this route, the preview server answers these requests with the index.html.
        // A 404 on /access/info means that Moonraker has no authorization, so no login is needed.
        await this.page.route(
            (url) => /^\/(server|access)\//.test(url.pathname),
            (route) => route.fulfill({ status: 404, json: { error: { code: 404, message: 'Not Found' } } })
        )
    }

    /** Overrides the response of a method. */
    respond<M extends RPCMethods>(method: M, response: MockResponse<M>): void {
        Object.assign(this.responses, { [method]: response })
    }

    /** Changes attributes of printer objects. A connected page gets them as status update. */
    updatePrinterObjects(changes: PrinterObjectsStatus): void {
        const updated = Object.entries(changes).map(([name, attributes]) => [
            name,
            { ...this.printerObjects[name], ...attributes },
        ])
        this.printerObjects = { ...this.printerObjects, ...Object.fromEntries(updated) }

        if (this.connection) this.notify('notify_status_update', changes, 0)
    }

    notify<N extends keyof MockNotifications>(method: N, ...params: MockNotifications[N]): void {
        if (!this.connection) throw new Error(`Cannot send ${method}: Mainsail is not connected to the Moonraker mock`)

        this.connection.send(JSON.stringify({ jsonrpc: '2.0', method, params }))
    }

    /** Closes the connection and rejects new ones until start() is called. */
    async stop(): Promise<void> {
        this.isRunning = false
        const connection = this.connection
        this.setConnection(null)
        await connection?.close()
    }

    /** Accepts connections again after stop(). Mainsail reconnects on its own. */
    start(): void {
        this.isRunning = true
    }

    private onConnection(connection: WebSocketRoute): void {
        if (!this.isRunning) {
            connection.close()
            return
        }

        this.setConnection(connection)
        connection.onClose(() => {
            // a reconnect may have replaced this connection already
            if (this.connection === connection) this.setConnection(null)
            // Playwright doesn't complete the close on its own, if there is a close handler
            connection.close()
        })
        connection.onMessage((message) => {
            const response = this.handleRequest(JSON.parse(message.toString()) as JsonRpcRequest)
            connection.send(JSON.stringify(response))
        })
    }

    private setConnection(connection: WebSocketRoute | null): void {
        clearInterval(this.procStatTimer)
        this.connection = connection
        if (!connection) return

        // empty, so it doesn't overwrite the values of machine.proc_stats
        this.procStatTimer = setInterval(() => this.notify('notify_proc_stat_update', {}), PROC_STAT_INTERVAL)
    }

    private handleRequest({ id, method, params }: JsonRpcRequest): JsonRpcResponse {
        try {
            return { jsonrpc: '2.0', id, result: this.getResult(method, params) }
        } catch (error) {
            if (!(error instanceof MoonrakerError)) throw error

            return { jsonrpc: '2.0', id, error: { code: error.code, message: error.message } }
        }
    }

    private getResult(method: string, params: unknown): unknown {
        const response: unknown = this.responses[method as RPCMethods]
        if (response === undefined) {
            console.warn(`[Moonraker mock] No response for "${method}". Add it with moonraker.respond().`)
            throw new MoonrakerError(JSON_RPC_METHOD_NOT_FOUND, `Method not found: ${method}`)
        }

        return typeof response === 'function' ? response(params) : response
    }

    private queryPrinterObjects(request: PrinterObjectsRequest): PrinterObjectsResponse {
        const status: PrinterObjectsStatus = {}
        for (const [name, attributes] of Object.entries(request)) {
            const object: Record<string, unknown> | undefined = this.printerObjects[name]
            if (!object) continue

            status[name] = attributes
                ? Object.fromEntries(Object.entries(object).filter(([attribute]) => attributes.includes(attribute)))
                : object
        }

        return { eventtime: 0, status }
    }
}
