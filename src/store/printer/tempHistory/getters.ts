import { datasetTypes } from '@/store/variables'
import { GetterTree } from 'vuex'
import { PrinterTempHistoryState, PrinterTempHistoryStateSerie } from '@/store/printer/tempHistory/types'
import { RootState } from '@/store/types'
import { GuiTempchartDatasetSetting } from '@/store/gui/types'
import {
    AVERAGE_TIME_RANGE,
    DEFAULT_TEMPERATURE_STORE_SIZE,
    hideObjects,
    isPercentDataset,
    serieDatasetType,
} from '@/store/printer/tempHistory/helpers'

export const getters = {
    getSerie:
        (state) =>
        (name: string): PrinterTempHistoryStateSerie | null =>
            state.series.find((serie) => serie.name === name) ?? null,

    getDatasetColor:
        (_state, getters) =>
        (name: string): string | null =>
            getters.getSerie(`${name}-temperature`)?.lineStyle.color ?? null,

    /** Dataset types of all series of an object, e.g. `['temperature', 'target', 'power']` */
    getSerieNames:
        (state) =>
        (name: string): string[] =>
            state.series
                .filter((serie) => serie.name.startsWith(`${name}-`))
                .map((serie) => serie.name.slice(name.length + 1)),

    /** The PWM axis is only needed, if a power or speed serie is visible */
    isPwmAxisVisible: (_state, getters): boolean => {
        const legends: Record<string, boolean> = getters.selectedLegends

        return Object.entries(legends).some(
            ([serieName, visible]) => visible && isPercentDataset(serieDatasetType(serieName))
        )
    },

    /** Average value of the last minute, percent datasets are returned in percent (0-100) */
    getAverage:
        (state) =>
        (name: string, type: string): number => {
            const key = `${name}-${type}`
            const minTime = Date.now() - AVERAGE_TIME_RANGE
            const values = state.source
                .filter((entry) => entry.date.getTime() > minTime)
                .map((entry) => entry[key])
                .filter((value): value is number => typeof value === 'number')

            if (!values.length) return 0

            const average = values.reduce((sum, value) => sum + value, 0) / values.length

            return isPercentDataset(type) ? average * 100 : average
        },

    getAveragePower:
        (_state, getters) =>
        (name: string): number =>
            getters.getAverage(name, 'power'),

    getAverageSpeed:
        (_state, getters) =>
        (name: string): number =>
            getters.getAverage(name, 'speed'),

    /** MCU and host temperature sensors, which can be hidden in the chart */
    hostMcuSensors: (_state, _getters, rootState): string[] => {
        const settings = rootState.printer?.configfile?.settings ?? {}
        const heaters: string[] = rootState.printer?.heaters?.available_heaters ?? []
        const sensors: string[] = rootState.printer?.heaters?.available_sensors ?? []

        return sensors.filter((fullName) => {
            if (heaters.includes(fullName) || fullName.startsWith('temperature_fan')) return false

            const sensorType = settings[fullName.toLowerCase()]?.sensor_type

            return typeof sensorType === 'string' && ['temperature_mcu', 'temperature_host'].includes(sensorType)
        })
    },

    /** Visibility of all series in the chart legend */
    selectedLegends: (state, getters, rootState): Record<string, boolean> => {
        let selected: Record<string, boolean> = {}
        const sensors: string[] = rootState.printer?.heaters?.available_sensors ?? []
        const monitors: string[] = rootState.printer?.heaters?.available_monitors ?? []
        const tempchart = rootState.gui?.view?.tempchart
        const datasetSettings = tempchart?.datasetSettings ?? {}
        const serieNames = state.series.map((serie) => serie.name)

        // visibility stored in the gui settings
        Object.entries(datasetSettings)
            .filter(([name]) => sensors.includes(name) || monitors.includes(name))
            .forEach(([name, settings]) => {
                datasetTypes
                    .filter((type) => type in settings && serieNames.includes(`${name}-${type}`))
                    .forEach((type) => {
                        selected[`${name}-${type}`] = settings[type as keyof GuiTempchartDatasetSetting] as boolean
                    })
            })

        // default visibility: percent series are hidden
        serieNames
            .filter((serieName) => !(serieName in selected))
            .forEach((serieName) => {
                selected[serieName] = !isPercentDataset(serieDatasetType(serieName))
            })

        if (tempchart?.hideMcuHostSensors) selected = hideObjects(selected, getters.hostMcuSensors)
        if (tempchart?.hideMonitors) selected = hideObjects(selected, monitors)

        return selected
    },

    temperatureStoreSize: (_state, _getters, _rootState, rootGetters): number =>
        rootGetters['server/getConfigValue']('data_store', 'temperature_store_size', DEFAULT_TEMPERATURE_STORE_SIZE),
} satisfies GetterTree<PrinterTempHistoryState, RootState>
