import Vue from 'vue'
import { ActionTree } from 'vuex'
import { RootState } from '@/store/types'
import { ServerAnnouncementsState, ServerAnnouncementsStateEntry } from './types'
import { isJsonRpcError } from '@/types/moonraker'
import type {
    AnnouncementDismissedNotification,
    AnnouncementEntry,
    AnnouncementUpdateNotification,
    AnnouncementWakeNotification,
} from '@/types/moonraker/AnnouncementsRPC'
import type { mutations } from '@/store/server/announcements/mutations'

const LOG_PREFIX = '[Server][Announcements]'
const logDebug = (...args: unknown[]) => window.console.debug(LOG_PREFIX, ...args)
const logError = (...args: unknown[]) => window.console.error(LOG_PREFIX, ...args)

const timestampToDate = (timestamp: number | null): Date | null => (timestamp ? new Date(timestamp * 1000) : null)

const convertEntry = (entry: AnnouncementEntry): ServerAnnouncementsStateEntry => ({
    ...entry,
    date: new Date(entry.date * 1000),
    date_dismissed: timestampToDate(entry.date_dismissed),
    dismiss_wake: timestampToDate(entry.dismiss_wake),
})

export const actions = {
    reset({ commit }): void {
        commit('reset')
    },

    async init({ commit, dispatch }): Promise<void> {
        logDebug('init')

        try {
            const response = await Vue.$socket.request('server.announcements.list')

            commit('setEntries', response.entries.map(convertEntry))
            commit('setFeeds', response.feeds)
        } catch (error) {
            // connection loss, timeouts etc. are handled by server/init
            if (!isJsonRpcError(error)) throw error

            // Moonraker answered with an error: the component is optional, so report it instead of failing the init
            logError('Failed to initialize announcements:', error)
            await dispatch('server/addFailedInitComponent', 'announcements', { root: true })
        }
    },

    notifyAnnouncementUpdate({ commit }, payload: AnnouncementUpdateNotification): void {
        commit('setEntries', payload.entries.map(convertEntry))
    },

    notifyAnnouncementDismissed({ commit }, payload: AnnouncementDismissedNotification): void {
        commit('setDismissed', { entry_id: payload.entry_id, dismissed: true })
    },

    notifyAnnouncementWake({ commit }, payload: AnnouncementWakeNotification): void {
        commit('setDismissed', { entry_id: payload.entry_id, dismissed: false })
    },

    /**
     * Dismiss an announcement. Without a wake_time the announcement stays dismissed indefinitely.
     * The state is updated via the notify_announcement_dismissed notification.
     */
    async dismiss(_, payload: { entry_id: string; wake_time?: number | null }): Promise<void> {
        const { entry_id, wake_time } = payload

        // Moonraker rejects an explicit null, so wake_time has to be omitted to dismiss indefinitely
        const params = wake_time == null ? { entry_id } : { entry_id, wake_time }

        await Vue.$socket.request('server.announcements.dismiss', params)
    },
} satisfies ActionTree<ServerAnnouncementsState, RootState, typeof mutations>
