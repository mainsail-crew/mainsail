import { getDefaultState } from './index'
import Vue from 'vue'
import { MutationTree } from 'vuex'
import {
    PrinterTempHistoryState,
    PrinterTempHistoryStateSerie,
    PrinterTempHistoryStateSourceEntry,
} from '@/store/printer/tempHistory/types'
import { recolorSerie } from '@/store/printer/tempHistory/helpers'

export const mutations = {
    reset(state): void {
        Object.assign(state, getDefaultState())
    },

    setSource(state, source: PrinterTempHistoryStateSourceEntry[]): void {
        Vue.set(state, 'source', source)
    },

    setSeries(state, series: PrinterTempHistoryStateSerie[]): void {
        Vue.set(state, 'series', series)
    },

    /** Appends an entry and drops the oldest entries, so the source never exceeds maxHistory */
    addToSource(state, payload: { entry: PrinterTempHistoryStateSourceEntry; maxHistory: number }): void {
        // slice(-0) would keep everything, so a temperature_store_size of 0 needs its own case
        const source = payload.maxHistory > 0 ? [...state.source, payload.entry].slice(-payload.maxHistory) : []
        Vue.set(state, 'source', source)
    },

    setUpdateSourceInterval(state, interval: ReturnType<typeof setInterval> | null): void {
        Vue.set(state, 'updateSourceInterval', interval)
    },

    setPendingRequestId(state, requestId: number | null): void {
        Vue.set(state, 'pendingRequestId', requestId)
    },

    /** Changes the color of all series of an object (e.g. `extruder-temperature`, `extruder-target`) */
    setColor(state, payload: { name: string; color: string }): void {
        const series = state.series.map((serie) => {
            if (serie.name !== payload.name && !serie.name.startsWith(`${payload.name}-`)) return serie

            return recolorSerie(serie, payload.color)
        })

        Vue.set(state, 'series', series)
    },
} satisfies MutationTree<PrinterTempHistoryState>
