import { ActionContext, ActionTree } from 'vuex'
import { RootState } from '@/store/types'
import { GuiHeightmapState } from './types'
import type { mutations } from '@/store/gui/heightmap/mutations'

export const actions = {
    reset({ commit }): void {
        commit('reset')
    },

    async saveSetting<T extends keyof GuiHeightmapState>(
        { dispatch }: ActionContext<GuiHeightmapState, RootState>,
        payload: { name: T; value: GuiHeightmapState[T] }
    ): Promise<void> {
        const key = `heightmap.${payload.name}`
        await dispatch('gui/saveSetting', { name: key, value: payload.value }, { root: true })
    },
} satisfies ActionTree<GuiHeightmapState, RootState, typeof mutations>
