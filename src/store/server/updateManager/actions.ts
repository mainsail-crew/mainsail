import Vue from 'vue'
import { ActionTree } from 'vuex'
import { ServerUpdateManagerState } from '@/store/server/updateManager/types'
import { RootState } from '@/store/types'
import { isJsonRpcError, JSON_RPC_METHOD_NOT_FOUND } from '@/types/moonraker'
import { convertVersionInfo, logDebug, logError } from '@/store/server/updateManager/helpers'
import type {
    UpdateManagerRefreshedNotification,
    UpdateManagerResponseNotification,
    UpdateManagerStatus,
} from '@/types/moonraker/UpdateManagerRPC'
import type { mutations } from '@/store/server/updateManager/mutations'

export const actions = {
    reset({ commit }): void {
        commit('reset')
    },

    async init({ dispatch }): Promise<void> {
        logDebug('init')

        try {
            await dispatch('fetchStatus')
        } catch (error) {
            // connection loss, timeouts etc. are handled by server/init
            if (!isJsonRpcError(error)) throw error

            // Moonraker answered with an error: the component is optional, so report it instead of failing the init
            logError('Failed to initialize the update manager:', error)
            await dispatch('server/addFailedInitComponent', 'update_manager', { root: true })
        }
    },

    async notifyUpdateRefreshed({ dispatch }, payload: UpdateManagerRefreshedNotification): Promise<void> {
        await dispatch('applyStatus', payload)
    },

    async notifyUpdateResponse({ commit, dispatch }, payload: UpdateManagerResponseNotification): Promise<void> {
        commit('addUpdateResponse', payload)
        if (!payload.complete) return

        try {
            await dispatch('fetchStatus')
        } catch (error) {
            logError('Failed to load the update status after the update:', error)
        }
    },

    async fetchStatus({ dispatch }): Promise<void> {
        const status = await Vue.$socket.request('machine.update.status')

        await dispatch('applyStatus', status)
    },

    /** Refreshes the update state of all software. This is CPU intensive, so only call it on user request */
    async refresh({ dispatch }): Promise<void> {
        let status: UpdateManagerStatus

        try {
            status = await Vue.$socket.request('machine.update.refresh')
        } catch (error) {
            // machine.update.refresh was added in Moonraker v0.7.1-838, older versions refresh via the status request
            if (!isJsonRpcError(error) || error.code !== JSON_RPC_METHOD_NOT_FOUND) throw error

            status = await Vue.$socket.request('machine.update.status', { refresh: true })
        }

        await dispatch('applyStatus', status)
    },

    applyStatus({ commit, state }, status: UpdateManagerStatus): void {
        const { version_info, ...rest } = status

        commit('setStatus', { ...rest, ...convertVersionInfo(version_info) })

        // the last update response is lost, if the connection drops during the update (e.g. Moonraker restarts itself)
        if (!status.busy && !state.updateResponse.complete) commit('completeUpdateResponse')
    },

    /**
     * Upgrades a software or the system packages (name `system`).
     * The promise resolves after the update has finished, the progress is reported via notify_update_response.
     */
    async upgrade(_, name: string): Promise<void> {
        // machine.update.upgrade is newer than the minimum supported Moonraker version, so use the deprecated endpoints
        switch (name) {
            case 'klipper':
                await Vue.$socket.request('machine.update.klipper')
                return

            case 'moonraker':
                await Vue.$socket.request('machine.update.moonraker')
                return

            case 'system':
                await Vue.$socket.request('machine.update.system')
                return

            default:
                await Vue.$socket.request('machine.update.client', { name })
        }
    },

    /** Upgrades all software, the progress is reported via notify_update_response */
    async upgradeAll(): Promise<void> {
        await Vue.$socket.request('machine.update.full')
    },

    /** Recovers a dirty or corrupt git repo, `hard` clones the repo again */
    async recover(_, payload: { name: string; hard: boolean }): Promise<void> {
        await Vue.$socket.request('machine.update.recover', payload)
    },

    resetUpdateResponse({ commit }): void {
        commit('resetUpdateResponse')
    },
} satisfies ActionTree<ServerUpdateManagerState, RootState, typeof mutations>
