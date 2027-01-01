import Vue from 'vue'
import { getDefaultRendering, getDefaultState } from './index'
import { MutationTree } from 'vuex'
import {
    ServerTimelapseState,
    ServerTimelapseStateLastFrame,
    ServerTimelapseStateRendering,
} from '@/store/server/timelapse/types'
import type { TimelapseSettings } from '@/types/moonraker/TimelapseRPC'

export const mutations = {
    reset(state): void {
        Object.assign(state, getDefaultState())
    },

    setSettings(state, settings: TimelapseSettings): void {
        Vue.set(state, 'settings', settings)
    },

    setLastFrame(state, lastFrame: ServerTimelapseStateLastFrame): void {
        Vue.set(state, 'lastFrame', lastFrame)
    },

    setRendering(state, rendering: ServerTimelapseStateRendering): void {
        Vue.set(state, 'rendering', rendering)
    },

    resetRendering(state): void {
        Vue.set(state, 'rendering', getDefaultRendering())
    },
} satisfies MutationTree<ServerTimelapseState>
