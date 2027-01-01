import { getDefaultState } from './index'
import { MutationTree } from 'vuex'
import { GuiHeightmapState } from './types'

export const mutations = {
    reset(state) {
        Object.assign(state, getDefaultState())
    },
} satisfies MutationTree<GuiHeightmapState>
