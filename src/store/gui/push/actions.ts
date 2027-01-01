import { ActionTree } from 'vuex'
import { RootState } from '@/store/types'
import { GuiPushState } from './types'

export const actions = {
    saveSetting({ dispatch }, payload: { name: string; value: unknown }): void {
        dispatch(
            'gui/saveSetting',
            {
                name: 'push.' + payload.name,
                value: payload.value,
            },
            { root: true }
        )
    },
} satisfies ActionTree<GuiPushState, RootState>
