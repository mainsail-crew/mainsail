export interface GuiMaintenanceState {
    entries: Record<string, GuiMaintenanceStateEntry>
}

export interface GuiMaintenanceStateEntry {
    id?: string
    name: string
    note: string
    perform_note: string | null
    start_time: number
    end_time: number | null
    start_filament: number
    end_filament: number | null
    start_printtime: number
    end_printtime: number | null
    last_entry: string | null

    reminder: {
        type: null | 'one-time' | 'repeat'

        filament: {
            bool: boolean
            value: number | null
        }

        printtime: {
            bool: boolean
            value: number | null
        }

        date: {
            bool: boolean
            value: number | null
        }
    }
}

/** A maintenance entry as the getters return it, the id is the key of the entry in the state */
export interface GuiMaintenanceEntry extends GuiMaintenanceStateEntry {
    id: string
}

export interface HistoryListRowMaintenance extends GuiMaintenanceEntry {
    type: 'maintenance'
    select_id: string
}

export interface MaintenanceJson {
    entries: MaintenanceJsonEntry[]
}

export interface MaintenanceJsonEntry {
    name: string
    note?: string
    reminder?: {
        type: null | 'one-time' | 'repeat'
        filament?: {
            bool: boolean
            value: number | null
        }
        printtime?: {
            bool: boolean
            value: number | null
        }
        date?: {
            bool: boolean
            value: number | null
        }
    }
}
