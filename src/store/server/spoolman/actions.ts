import Vue from 'vue'
import { ActionTree } from 'vuex'
import { RootState } from '@/store/types'
import { ServerSpoolmanState } from '@/store/server/spoolman/types'
import {
    fetchSpoolman,
    isSpoolmanRequestError,
    logDebug,
    logError,
    normalizeSpoolId,
} from '@/store/server/spoolman/helpers'
import { isJsonRpcError } from '@/types/moonraker'
import type {
    SpoolmanActiveSpoolSetNotification,
    SpoolmanStatusChangedNotification,
} from '@/types/moonraker/SpoolmanRPC'
import type { mutations } from '@/store/server/spoolman/mutations'

export const actions = {
    reset({ commit }): void {
        commit('reset')
    },

    async init({ commit, dispatch, state }): Promise<void> {
        logDebug('init')

        try {
            const status = await Vue.$socket.request('server.spoolman.status')

            commit('setActiveSpoolId', normalizeSpoolId(status.spool_id))
            commit('setConnected', status.spoolman_connected)
        } catch (error) {
            // connection loss, timeouts etc. are handled by server/init
            if (!isJsonRpcError(error)) throw error

            // Moonraker answered with an error: the component is optional, so report it instead of failing the init
            logError('Failed to initialize spoolman:', error)
            await dispatch('server/addFailedInitComponent', 'spoolman', { root: true })
            return
        }

        // without a connection to Spoolman, the data is loaded by notifySpoolmanStatusChanged
        if (!state.connected) return

        // Spoolman is an external server, so it being unreachable must not fail the init
        try {
            await dispatch('refreshActiveSpool')
        } catch (error) {
            if (!isSpoolmanRequestError(error)) throw error

            logError('Failed to load the active spool:', error)
            Vue.$toast.error(error.message)
        }

        // HappyHare and AFC need the spools to display their spool data, but don't wait for the (possibly large) list
        dispatch('refreshSpools').catch((error) => logError('Failed to load the spools:', error))
    },

    async notifySpoolmanStatusChanged({ commit, dispatch }, payload: SpoolmanStatusChangedNotification): Promise<void> {
        commit('setConnected', payload.spoolman_connected)
        if (!payload.spoolman_connected) return

        // the spools could have changed while Spoolman was not available
        const results = await Promise.allSettled([dispatch('refreshActiveSpool'), dispatch('refreshSpools')])
        results
            .filter((result): result is PromiseRejectedResult => result.status === 'rejected')
            .forEach((result) => logError('Failed to load the Spoolman data after reconnecting:', result.reason))
    },

    async notifyActiveSpoolSet(
        { commit, dispatch, state },
        payload: SpoolmanActiveSpoolSetNotification
    ): Promise<void> {
        commit('setActiveSpoolId', normalizeSpoolId(payload.spool_id))

        // without a connection to Spoolman, the new spool is loaded by notifySpoolmanStatusChanged
        if (!state.connected) {
            if (state.active_spool?.id !== state.active_spool_id) commit('setActiveSpool', null)
            return
        }

        try {
            await dispatch('refreshActiveSpool')
        } catch (error) {
            logError('Failed to load the active spool:', error)
            if (isSpoolmanRequestError(error)) Vue.$toast.error(error.message)
        }
    },

    /** Loads the active spool from Spoolman, or clears it if no spool is active. */
    async refreshActiveSpool({ commit, state }): Promise<void> {
        const spoolId = state.active_spool_id
        if (spoolId === null) {
            commit('setActiveSpool', null)
            return
        }

        const spool = await fetchSpoolman(`/v1/spool/${spoolId}`)

        // keep the spool list up to date, because Moonraker only reports the usage of the active spool
        commit('setSpool', spool)

        // the active spool could have changed while waiting for the response
        if (state.active_spool_id !== spoolId) return

        commit('setActiveSpool', spool)
    },

    async refreshSpools({ commit }): Promise<void> {
        const spools = await fetchSpoolman('/v1/spool')

        commit('setSpools', spools)
    },

    /**
     * Sets the active spool in Moonraker. `null` unsets the active spool and disables tracking.
     * The state is updated via the notify_active_spool_set notification.
     */
    async setActiveSpool(_, spoolId: number | null): Promise<void> {
        // Moonraker rejects an explicit null, so spool_id has to be omitted to unset the active spool
        const params = spoolId === null ? {} : { spool_id: spoolId }

        await Vue.$socket.request('server.spoolman.post_spool_id', params)
    },
} satisfies ActionTree<ServerSpoolmanState, RootState, typeof mutations>
