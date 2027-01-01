import Vue from 'vue'
import { ActionTree } from 'vuex'
import { RootState } from '@/store/types'
import { datasetInterval, datasetTypes } from '@/store/variables'
import { PrinterTempHistoryState, PrinterTempHistoryStateSourceEntry } from '@/store/printer/tempHistory/types'
import {
    buildDatasets,
    buildSeries,
    buildSource,
    buildStoreEntries,
    datasetKey,
    isHiddenObject,
    logDebug,
    logError,
    roundDatasetValue,
} from '@/store/printer/tempHistory/helpers'
import type { TemperatureStore } from '@/types/moonraker/ServerRPC'
import type { mutations } from '@/store/printer/tempHistory/mutations'

/** Ids are never reused (not even after a reset), so an outdated response can't match a newer request */
let lastRequestId = 0

export const actions = {
    reset({ commit, state }): void {
        if (state.updateSourceInterval !== null) clearInterval(state.updateSourceInterval)

        commit('reset')
    },

    /**
     * Loads the temperature store from Moonraker and (re)builds the chart source and series.
     * Errors are only logged, because the temperature chart is not required for the app init.
     * Calls while a request is pending are skipped (the chart requests a reload on every update while it is stale).
     * Responses of requests that were superseded by a reset (e.g. a printer switch) are discarded.
     */
    async init({ commit, dispatch, getters, rootGetters, rootState, state }): Promise<void> {
        if (state.pendingRequestId !== null) {
            logDebug('init skipped, the temperature store is already loading')
            return
        }

        logDebug('init')
        const requestId = ++lastRequestId
        commit('setPendingRequestId', requestId)

        let store: TemperatureStore
        try {
            store = await Vue.$socket.request('server.temperature_store', { include_monitors: true })
        } catch (error) {
            if (state.pendingRequestId !== requestId) return

            commit('setPendingRequestId', null)
            logError('Failed to load the temperature store:', error)
            return
        }

        if (state.pendingRequestId !== requestId) {
            logDebug('discarded an outdated temperature store response')
            return
        }

        commit('setPendingRequestId', null)

        // not awaited: the reset has to clear the old interval before the new one is set
        dispatch('reset')

        const heaters: string[] = rootState.printer?.heaters?.available_heaters ?? []
        const sensors: string[] = rootState.printer?.heaters?.available_sensors ?? []
        const monitors: string[] = rootState.printer?.heaters?.available_monitors ?? []
        const maxHistory: number = getters.temperatureStoreSize

        const entries = buildStoreEntries(store, [...sensors, ...monitors], heaters)
        const datasets = buildDatasets(entries, maxHistory)
        const storedColor = (name: string): string | null => {
            const color = rootGetters['gui/getDatasetValue']({ name, type: 'color' })

            return typeof color === 'string' && color !== '' ? color : null
        }

        commit('setSource', buildSource(datasets, maxHistory, new Date()))
        commit('setSeries', buildSeries(Object.keys(datasets), storedColor))

        const updateSourceInterval = setInterval(() => dispatch('updateSource'), datasetInterval)
        commit('setUpdateSourceInterval', updateSourceInterval)
    },

    /** Adds the current values of all temperature objects to the chart source */
    updateSource({ commit, getters, rootState, state }): void {
        const sensors: string[] = rootState.printer?.heaters?.available_sensors ?? []
        const monitors: string[] = rootState.printer?.heaters?.available_monitors ?? []
        const objects = [...sensors, ...monitors].filter((name) => !isHiddenObject(name))
        if (!objects.length) return

        // skip the update, if the browser fired the interval twice within the same second
        const now = new Date()
        const lastEntry = state.source[state.source.length - 1]
        if (
            lastEntry &&
            lastEntry.date.getSeconds() === now.getSeconds() &&
            now.getTime() - lastEntry.date.getTime() < datasetInterval
        )
            return

        const entry: PrinterTempHistoryStateSourceEntry = { date: now }
        objects.forEach((name) => {
            const printerObject = rootState.printer?.[name]
            if (typeof printerObject !== 'object' || printerObject === null) return

            datasetTypes
                .filter((type) => type in printerObject)
                .forEach((type) => {
                    entry[datasetKey(name, type)] = roundDatasetValue(
                        type,
                        (printerObject as Record<string, unknown>)[type]
                    )
                })
        })

        commit('addToSource', { entry, maxHistory: getters.temperatureStoreSize })
    },

    /** Changes the color of all series of a temperature object */
    setColor({ commit }, payload: { name: string; color: string }): void {
        commit('setColor', payload)
    },
} satisfies ActionTree<PrinterTempHistoryState, RootState, typeof mutations>
