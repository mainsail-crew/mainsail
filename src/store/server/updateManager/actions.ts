import Vue from 'vue'
import { ActionContext, ActionTree } from 'vuex'
import { ServerUpdateManagerState } from '@/store/server/updateManager/types'
import { RootState } from '@/store/types'
import { isJsonRpcError } from '@/types/moonraker'
import { convertVersionInfo, logDebug, logError } from '@/store/server/updateManager/helpers'
import type {
    UpdateManagerRefreshedNotification,
    UpdateManagerResponseNotification,
    UpdateManagerStatus,
} from '@/types/moonraker/UpdateManagerRPC'

type Context = ActionContext<ServerUpdateManagerState, RootState>

const commitStatus = ({ commit, state }: Context, status: UpdateManagerStatus): void => {
    const { version_info, ...rest } = status

    commit('setStatus', { ...rest, ...convertVersionInfo(version_info) })

    // the last update response is lost, if the connection drops during the update (e.g. Moonraker restarts itself)
    if (!status.busy && !state.updateResponse.complete) commit('completeUpdateResponse')
}

export const actions: ActionTree<ServerUpdateManagerState, RootState> = {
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

    notifyUpdateRefreshed(context, payload: UpdateManagerRefreshedNotification): void {
        commitStatus(context, payload)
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

    async fetchStatus(context): Promise<void> {
        const status = await Vue.$socket.emitAndWait('machine.update.status')

        commitStatus(context, status)
    },

    /** Refreshes the update state of all software. This is CPU intensive, so only call it on user request */
    async refresh(context): Promise<void> {
        const status = await Vue.$socket.emitAndWait('machine.update.refresh')

        commitStatus(context, status)
    },

    /**
     * Upgrades a software or the system packages (name `system`).
     * The promise resolves after the update has finished, the progress is reported via notify_update_response.
     */
    async upgrade(_, name: string): Promise<void> {
        // machine.update.upgrade is newer than the minimum supported Moonraker version, so use the deprecated endpoints
        switch (name) {
            case 'klipper':
                await Vue.$socket.emitAndWait('machine.update.klipper')
                return

            case 'moonraker':
                await Vue.$socket.emitAndWait('machine.update.moonraker')
                return

            case 'system':
                await Vue.$socket.emitAndWait('machine.update.system')
                return

            default:
                await Vue.$socket.emitAndWait('machine.update.client', { name })
        }
    },

    /** Upgrades all software, the progress is reported via notify_update_response */
    async upgradeAll(): Promise<void> {
        await Vue.$socket.emitAndWait('machine.update.full')
    },

    /** Recovers a dirty or corrupt git repo, `hard` clones the repo again */
    async recover(_, payload: { name: string; hard: boolean }): Promise<void> {
        await Vue.$socket.emitAndWait('machine.update.recover', payload)
    },

    resetUpdateResponse({ commit }): void {
        commit('resetUpdateResponse')
    },
}
