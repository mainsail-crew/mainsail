import Vue from 'vue'
import { getDefaultState } from './index'
import { MutationTree } from 'vuex'
import { PrinterState } from '@/store/printer/types'
import type { PrinterEndstopsStatus, PrinterInfo, PrinterObjectsStatus } from '@/types/moonraker/PrinterRPC'
import type { GcodeMetadata } from '@/types/moonraker/FileManagerRPC'

const isPlainObject = (value: unknown): value is Record<string, unknown> =>
    typeof value === 'object' && value !== null && !Array.isArray(value)

export const mutations: MutationTree<PrinterState> = {
    reset(state): void {
        const defaultState = getDefaultState()

        // the printer objects are dynamic, so all keys except the default state and the sub modules are removed
        Object.keys(state)
            .filter((key) => !(key in defaultState) && key !== 'tempHistory')
            .forEach((key) => Vue.delete(state, key))

        Object.assign(state, defaultState)
    },

    setInfo(state, info: PrinterInfo): void {
        Vue.set(state, 'app_name', info.app ?? null)
        Vue.set(state, 'hostname', info.hostname)
        Vue.set(state, 'software_version', info.software_version)
        Vue.set(state, 'cpu_info', info.cpu_info)
    },

    /**
     * Merges the (changed) attributes of printer objects into the state.
     * The attributes are set one by one instead of replacing the whole object, because status updates arrive
     * several times per second and only the watchers of the changed attributes should be triggered.
     */
    setStatus(state, status: PrinterObjectsStatus): void {
        Object.entries(status).forEach(([key, value]) => {
            const current = state[key]
            if (!isPlainObject(value)) {
                Vue.set(state, key, value)
                return
            }

            // copy new objects, so later updates don't modify the payload
            if (!isPlainObject(current)) {
                Vue.set(state, key, { ...value })
                return
            }

            Object.entries(value).forEach(([attribute, attributeValue]) => {
                Vue.set(current, attribute, attributeValue)
            })
        })
    },

    setCurrentFile(state, file: GcodeMetadata): void {
        Vue.set(state, 'current_file', { ...file })
    },

    setEndstops(state, endstops: PrinterEndstopsStatus): void {
        Vue.set(state, 'endstops', endstops)
    },

    clearScrewsTiltAdjust(state): void {
        if (!state.screws_tilt_adjust) return

        Vue.set(state, 'screws_tilt_adjust', { ...state.screws_tilt_adjust, error: false, results: {} })
    },
}
