import { ActionTree } from 'vuex'
import { RootState } from '@/store/types'
import { GuiNavigationState, GuiNavigationStateEntry } from '@/store/gui/navigation/types'
import type { mutations } from '@/store/gui/navigation/mutations'

export const actions = {
    reset({ commit }): void {
        commit('reset')
    },

    async upload({ state, dispatch }): Promise<void> {
        const key = 'navigation.entries'
        await dispatch('gui/saveSetting', { name: key, value: state.entries }, { root: true })
    },

    updatePos({ commit }, payload: GuiNavigationStateEntry): void {
        commit('update', { parameter: 'position', entry: payload })
    },

    async changeVisibility(
        { commit, dispatch },
        payload: GuiNavigationStateEntry & { orgTitle?: string }
    ): Promise<void> {
        commit('update', { parameter: 'toggleVisibility', entry: payload })
        await dispatch('upload')
    },
} satisfies ActionTree<GuiNavigationState, RootState, typeof mutations>
