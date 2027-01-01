import Vue from 'vue'
import { ActionTree } from 'vuex'
import { RootState } from '@/store/types'
import { v4 as uuidv4 } from 'uuid'
import { GuiPresetsState, GuiPresetsStatePreset } from '@/store/gui/presets/types'
import type { mutations } from '@/store/gui/presets/mutations'

export const actions = {
    reset({ commit }): void {
        commit('reset')
    },

    async saveSetting({ dispatch }, payload: { name: string; value: GuiPresetsStatePreset | string }): Promise<void> {
        await dispatch('gui/saveSetting', { name: `presets.${payload.name}`, value: payload.value }, { root: true })
    },

    async updateOrCreate({ commit }, payload: GuiPresetsStatePreset): Promise<void> {
        const { id, ...value } = payload
        const presetId = id ?? uuidv4()

        // replace the whole preset (gui/saveSetting deep-merges and would keep removed heaters)
        commit('store', { id: presetId, value })
        await Vue.$socket.request('server.database.post_item', {
            namespace: 'mainsail',
            key: `presets.presets.${presetId}`,
            value,
        })
    },

    async delete({ commit, dispatch }, presetId: string): Promise<void> {
        await dispatch('gui/deleteSetting', `presets.presets.${presetId}`, { root: true })
        commit('delete', presetId)
    },
} satisfies ActionTree<GuiPresetsState, RootState, typeof mutations>
