import { ActionTree } from 'vuex'
import { RootState } from '@/store/types'
import { GuiGcodehistoryState } from '@/store/gui/gcodehistory/types'
import { maxGcodeHistory } from '@/store/variables'
import type { mutations } from '@/store/gui/gcodehistory/mutations'

export const actions = {
    reset({ commit }): void {
        commit('reset')
    },

    async addToHistory({ dispatch, state }, gcode: string): Promise<void> {
        const newHistory = [...state.entries]
        newHistory.push(gcode)

        while (newHistory.length > maxGcodeHistory) newHistory.splice(0, 1)

        await dispatch(
            'gui/saveSetting',
            {
                name: 'gcodehistory.entries',
                value: newHistory,
            },
            { root: true }
        )
    },
} satisfies ActionTree<GuiGcodehistoryState, RootState, typeof mutations>
