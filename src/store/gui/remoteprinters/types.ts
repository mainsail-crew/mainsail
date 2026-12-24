import { FarmPrinterConnectionState, FarmPrinterSettings } from '@/store/farm/printer/types'

export interface GuiRemoteprintersState {
    printers: Record<string, GuiRemoteprintersStatePrinter>
}

export interface GuiRemoteprintersStatePrinter {
    id?: string | null
    hostname: string
    port: number
    path?: string | null
    name?: string | null
    socket?: FarmPrinterConnectionState
    settings?: FarmPrinterSettings
}

/** A remote printer as the getters return it, the id is the key of the printer in the state */
export interface GuiRemoteprintersPrinter extends GuiRemoteprintersStatePrinter {
    id: string
}

/**
 * A remote printer as it is stored in the Moonraker database, the local storage or the config.json.
 * Older versions stored the port of the form as a string, and the port is optional in the config.json.
 */
export type StoredRemotePrinter = Omit<GuiRemoteprintersStatePrinter, 'port'> & { port?: number | string }
