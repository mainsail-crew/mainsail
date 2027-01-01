import type {
    PrinterTempHistoryStateSerie,
    PrinterTempHistoryStateSourceEntry,
} from '@/store/printer/tempHistory/types'

export const serie = (name: string, color = '#ffffff'): PrinterTempHistoryStateSerie => ({
    id: 1,
    color,
    type: 'line',
    name,
    yAxisIndex: 0,
    encode: { x: 'date', y: name },
    animation: false,
    lineStyle: { color, width: 2, opacity: 0.9 },
    showSymbol: false,
    emphasis: { lineStyle: { color, width: 2, opacity: 0.9 } },
})

export const targetSerie = (name: string, color = '#ffffff'): PrinterTempHistoryStateSerie => ({
    ...serie(name, color),
    areaStyle: { color, opacity: 0.1 },
    emphasis: { lineStyle: { color, width: 0, opacity: 0.9 }, areaStyle: { color, opacity: 0.1 } },
})

export const sourceEntry = (
    secondsAgo: number,
    values: Record<string, number | null> = {}
): PrinterTempHistoryStateSourceEntry => ({
    date: new Date(Date.now() - secondsAgo * 1000),
    ...values,
})
