import Vue from 'vue'
import { ActionTree } from 'vuex'
import { ServerTimelapseState } from '@/store/server/timelapse/types'
import { RootState } from '@/store/types'
import { isJsonRpcError } from '@/types/moonraker'
import {
    convertLastFrameInfo,
    convertNewFrameEvent,
    convertRenderEvent,
    logDebug,
    logError,
} from '@/store/server/timelapse/helpers'
import type {
    TimelapseNotification,
    TimelapseRenderResult,
    TimelapseSaveFramesResult,
    TimelapseWritableSettings,
} from '@/types/moonraker/TimelapseRPC'
import type { mutations } from '@/store/server/timelapse/mutations'

export const actions = {
    reset({ commit }): void {
        commit('reset')
    },

    async init({ commit, dispatch }): Promise<void> {
        logDebug('init')

        try {
            const [settings, lastFrameInfo] = await Promise.all([
                Vue.$socket.request('machine.timelapse.get_settings'),
                Vue.$socket.request('machine.timelapse.lastframeinfo'),
            ])

            commit('setSettings', settings)
            commit('setLastFrame', convertLastFrameInfo(lastFrameInfo))
        } catch (error) {
            // connection loss, timeouts etc. are handled by server/init
            if (!isJsonRpcError(error)) throw error

            // Moonraker answered with an error: the component is optional, so report it instead of failing the init
            logError('Failed to initialize timelapse:', error)
            await dispatch('server/addFailedInitComponent', 'timelapse', { root: true })
        }
    },

    notifyTimelapseEvent({ commit, state }, payload: TimelapseNotification): void {
        switch (payload.action) {
            case 'newframe': {
                const lastFrame = convertNewFrameEvent(payload)
                if (lastFrame === null) {
                    logDebug('Failed to capture a frame')
                    return
                }

                commit('setLastFrame', lastFrame)
                return
            }

            case 'render':
                if (payload.status === 'error') {
                    Vue.$toast.error(payload.msg)
                    commit('resetRendering')
                    return
                }

                commit('setRendering', convertRenderEvent(payload, state.rendering.progress))
                return

            default:
                logDebug('Unknown timelapse event:', payload)
        }
    },

    async saveSettings({ commit }, settings: Partial<TimelapseWritableSettings>): Promise<void> {
        const response = await Vue.$socket.request('machine.timelapse.post_settings', settings)

        commit('setSettings', response)
    },

    /** Follows a renamed webcam, if it is the timelapse camera */
    async renameCamera({ dispatch, state }, payload: { oldName: string; newName: string }): Promise<void> {
        if (state.settings.camera !== payload.oldName) return

        await dispatch('saveSettings', { camera: payload.newName })
    },

    /**
     * Renders the captured frames. The promise only resolves after rendering has finished,
     * the progress is reported via the notify_timelapse_event notification.
     */
    async render(): Promise<TimelapseRenderResult> {
        return await Vue.$socket.request('machine.timelapse.render')
    },

    async saveFrames(): Promise<TimelapseSaveFramesResult> {
        return await Vue.$socket.request('machine.timelapse.saveframes')
    },

    resetRendering({ commit }): void {
        commit('resetRendering')
    },
} satisfies ActionTree<ServerTimelapseState, RootState, typeof mutations>
