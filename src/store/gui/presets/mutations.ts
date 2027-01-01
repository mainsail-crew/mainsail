import { getDefaultState } from './index'
import { MutationTree } from 'vuex'
import Vue from 'vue'
import { GuiPresetsState, GuiPresetsStatePreset } from '@/store/gui/presets/types'

export const mutations = {
    reset(state): void {
        Object.assign(state, getDefaultState())
    },

    store(state, payload: { id: string; value: GuiPresetsStatePreset }): void {
        Vue.set(state.presets, payload.id, payload.value)
    },

    delete(state, presetId: string): void {
        if (!(presetId in state.presets)) return

        Vue.delete(state.presets, presetId)
    },
} satisfies MutationTree<GuiPresetsState>
