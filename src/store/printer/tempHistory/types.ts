import type { TemperatureStoreEntry } from '@/types/moonraker/ServerRPC'

export interface PrinterTempHistoryState {
    source: PrinterTempHistoryStateSourceEntry[]
    series: PrinterTempHistoryStateSerie[]
    updateSourceInterval: ReturnType<typeof setInterval> | null
    /** Id of the pending temperature store request, null when no request is pending */
    pendingRequestId: number | null
}

/** Dataset types of a temperature object, derived from the plural keys of the Moonraker temperature store */
export type PrinterTempHistoryDatasetType = keyof TemperatureStoreEntry extends `${infer T}s` ? T : never

export interface PrinterTempHistoryStateLineStyle {
    color: string
    width: number
    opacity: number
    type?: string
}

export interface PrinterTempHistoryStateAreaStyle {
    color: string
    opacity: number
}

/** ECharts line serie of a single dataset (e.g. `extruder-temperature`) */
export interface PrinterTempHistoryStateSerie {
    id: number
    color: string
    type: string
    name: string
    yAxisIndex: number
    encode: {
        x: string
        y: string
    }
    animation: boolean
    lineStyle: PrinterTempHistoryStateLineStyle
    areaStyle?: PrinterTempHistoryStateAreaStyle
    showSymbol: boolean
    emphasis: {
        lineStyle: PrinterTempHistoryStateLineStyle
        areaStyle?: PrinterTempHistoryStateAreaStyle
    }
}

/** One sample of all datasets, keyed by `<object name>-<dataset type>` */
export interface PrinterTempHistoryStateSourceEntry {
    date: Date
    [key: string]: Date | number | null
}
