import {
    colorArray,
    colorChamber,
    colorHeaterBed,
    datasetInterval,
    datasetTypes,
    datasetTypesInPercents,
} from '@/store/variables'
import type {
    PrinterTempHistoryDatasetType,
    PrinterTempHistoryStateAreaStyle,
    PrinterTempHistoryStateLineStyle,
    PrinterTempHistoryStateSerie,
    PrinterTempHistoryStateSourceEntry,
} from '@/store/printer/tempHistory/types'
import type { TemperatureStore, TemperatureStoreEntry } from '@/types/moonraker/ServerRPC'

/*
 * Constants
 */

/** Default size of the Moonraker temperature store ([data_store] temperature_store_size) */
export const DEFAULT_TEMPERATURE_STORE_SIZE = 1200

/** Time range of the average values in ms */
export const AVERAGE_TIME_RANGE = 60 * 1000

const SERIE_LINE_WIDTH = 2
const SERIE_LINE_OPACITY = 0.9
const TARGET_AREA_OPACITY = 0.1
const PERCENT_LINE_WIDTH = 1.5
const PERCENT_LINE_OPACITY = 0.75

/*
 * Logging
 */

const LOG_PREFIX = '[Printer][TempHistory]'
export const logDebug = (...args: unknown[]) => window.console.debug(LOG_PREFIX, ...args)
export const logError = (...args: unknown[]) => window.console.error(LOG_PREFIX, ...args)

/*
 * Objects & datasets
 */

/** Objects with a leading underscore in their name (e.g. `temperature_sensor _hidden`) are hidden in Klipper */
export const isHiddenObject = (name: string): boolean => name.slice(name.indexOf(' ') + 1).startsWith('_')

export const isPercentDataset = (type: string): boolean => datasetTypesInPercents.includes(type)

export const datasetKey = (name: string, type: PrinterTempHistoryDatasetType): string => `${name}-${type}`

/** Object name of a serie name (inverse of datasetKey), e.g. `heater_generic dryer-target` -> `heater_generic dryer` */
export const serieObjectName = (serieName: string): string => serieName.slice(0, serieName.lastIndexOf('-'))

/** Dataset type of a serie name (inverse of datasetKey), e.g. `heater_generic dryer-target` -> `target` */
export const serieDatasetType = (serieName: string): string => serieName.slice(serieName.lastIndexOf('-') + 1)

/** Returns the legend selection with all series of the given objects hidden */
export const hideObjects = (selected: Record<string, boolean>, objects: string[]): Record<string, boolean> =>
    Object.fromEntries(
        Object.entries(selected).map(([serieName, visible]) => [
            serieName,
            visible && !objects.includes(serieObjectName(serieName)),
        ])
    )

/** Round temperatures to 0.1 °C and percent values to 0.1 % */
export const roundDatasetValue = (type: PrinterTempHistoryDatasetType, value: unknown): number | null => {
    if (typeof value !== 'number') return null
    if (isPercentDataset(type)) return Math.round(value * 1000) / 1000

    return Math.round(value * 10) / 10
}

/** Empty history for objects that are missing in the temperature store (e.g. new sensors after a config change) */
const emptyStoreEntry = (name: string, heaters: string[]): TemperatureStoreEntry => {
    if (heaters.includes(name)) return { temperatures: [], targets: [], powers: [] }
    if (name.startsWith('temperature_fan ')) return { temperatures: [], targets: [], speeds: [] }

    return { temperatures: [] }
}

/** Temperature store entries of all visible objects, objects that no longer exist in Klipper are dropped */
export const buildStoreEntries = (
    store: TemperatureStore,
    objects: string[],
    heaters: string[]
): Record<string, TemperatureStoreEntry> => {
    const entries: Record<string, TemperatureStoreEntry> = {}

    objects
        .filter((name) => !isHiddenObject(name))
        .forEach((name) => {
            entries[name] = store[name] ?? emptyStoreEntry(name, heaters)
        })

    return entries
}

/** Pads or trims a history to exactly `length` values, so all histories end with the latest value */
const alignHistory = (values: (number | null)[], length: number): (number | null)[] => {
    const latest = length > 0 ? values.slice(-length) : []

    return [...Array<null>(length - latest.length).fill(null), ...latest]
}

/** All dataset histories of the store entries, keyed by the dataset key */
export const buildDatasets = (
    entries: Record<string, TemperatureStoreEntry>,
    length: number
): Record<string, (number | null)[]> => {
    const datasets: Record<string, (number | null)[]> = {}

    Object.entries(entries).forEach(([name, entry]) => {
        datasetTypes.forEach((type) => {
            const values = entry[`${type}s`]
            if (values) datasets[datasetKey(name, type)] = alignHistory(values, length)
        })
    })

    return datasets
}

/** Converts the dataset histories to chart source entries, one entry per second ending at `now` */
export const buildSource = (
    datasets: Record<string, (number | null)[]>,
    length: number,
    now: Date
): PrinterTempHistoryStateSourceEntry[] =>
    Array.from({ length }, (_, index) => {
        const entry: PrinterTempHistoryStateSourceEntry = {
            date: new Date(now.getTime() - datasetInterval * (length - index)),
        }

        Object.entries(datasets).forEach(([key, values]) => {
            entry[key] = values[index]
        })

        return entry
    })

/*
 * Series
 */

const randomColor = (): string =>
    '#' +
    Math.floor(0xffffff * Math.random())
        .toString(16)
        .padStart(6, '0')

/** Returns the default colors of new objects: fixed colors first, random colors when they are used up */
const createColorPicker = () => {
    let index = 0

    return (name: string): string => {
        if (name.endsWith(' chamber')) return colorChamber
        if (name === 'heater_bed') return colorHeaterBed

        return colorArray[index++] ?? randomColor()
    }
}

const createLineStyle = (color: string): PrinterTempHistoryStateLineStyle => ({
    color,
    width: SERIE_LINE_WIDTH,
    opacity: SERIE_LINE_OPACITY,
})

const createTemperatureSerie = (id: number, name: string, color: string): PrinterTempHistoryStateSerie => {
    const key = datasetKey(name, 'temperature')

    return {
        id,
        color,
        type: 'line',
        name: key,
        encode: { x: 'date', y: key },
        animation: false,
        yAxisIndex: 0,
        lineStyle: createLineStyle(color),
        showSymbol: false,
        emphasis: { lineStyle: createLineStyle(color) },
    }
}

const createSubSerie = (
    temperatureSerie: PrinterTempHistoryStateSerie,
    id: number,
    name: string,
    type: PrinterTempHistoryDatasetType
): PrinterTempHistoryStateSerie => {
    const key = datasetKey(name, type)
    const { color } = temperatureSerie
    let lineStyle: PrinterTempHistoryStateLineStyle = { ...temperatureSerie.lineStyle }
    let areaStyle: PrinterTempHistoryStateAreaStyle | undefined
    let yAxisIndex = temperatureSerie.yAxisIndex

    // targets are displayed as an area without a line
    if (type === 'target') {
        lineStyle = { ...lineStyle, width: 0 }
        areaStyle = { color, opacity: TARGET_AREA_OPACITY }
    }

    // percent values have their own axis and a dotted line
    if (isPercentDataset(type)) {
        yAxisIndex = 1
        lineStyle = { ...lineStyle, width: PERCENT_LINE_WIDTH, opacity: PERCENT_LINE_OPACITY, type: 'dotted' }
    }

    return {
        ...temperatureSerie,
        id,
        name: key,
        encode: { x: 'date', y: key },
        yAxisIndex,
        lineStyle,
        ...(areaStyle ? { areaStyle } : {}),
        emphasis: {
            lineStyle: { ...lineStyle },
            ...(areaStyle ? { areaStyle: { ...areaStyle } } : {}),
        },
    }
}

/**
 * Creates the chart series of all datasets: a temperature serie per object, followed by its target,
 * power and speed series. Objects without a stored color get a default color.
 */
export const buildSeries = (
    datasetKeys: string[],
    storedColor: (name: string) => string | null
): PrinterTempHistoryStateSerie[] => {
    const series: PrinterTempHistoryStateSerie[] = []
    const defaultColor = createColorPicker()
    const temperatureSuffix = datasetKey('', 'temperature')
    const names = datasetKeys
        .filter((key) => key.endsWith(temperatureSuffix))
        .map((key) => key.slice(0, -temperatureSuffix.length))
        .sort()

    names.forEach((name) => {
        const color = storedColor(name) ?? defaultColor(name)
        const temperatureSerie = createTemperatureSerie(series.length + 1, name, color)
        series.push(temperatureSerie)

        datasetTypes
            .filter((type) => type !== 'temperature' && datasetKeys.includes(datasetKey(name, type)))
            .forEach((type) => {
                series.push(createSubSerie(temperatureSerie, series.length + 1, name, type))
            })
    })

    return series
}

/** Returns the serie with a new color, without mutating the original serie */
export const recolorSerie = (serie: PrinterTempHistoryStateSerie, color: string): PrinterTempHistoryStateSerie => ({
    ...serie,
    color,
    lineStyle: { ...serie.lineStyle, color },
    ...(serie.areaStyle ? { areaStyle: { ...serie.areaStyle, color } } : {}),
    emphasis: {
        lineStyle: { ...serie.emphasis.lineStyle, color },
        ...(serie.emphasis.areaStyle ? { areaStyle: { ...serie.emphasis.areaStyle, color } } : {}),
    },
})
