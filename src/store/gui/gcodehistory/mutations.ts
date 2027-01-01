import { getDefaultState } from './index'
import { MutationTree } from 'vuex'
import { GuiGcodehistoryState } from '@/store/gui/gcodehistory/types'

export const mutations = {
    reset(state): void {
        Object.assign(state, getDefaultState())
    },
} satisfies MutationTree<GuiGcodehistoryState>
