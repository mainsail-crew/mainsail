import { getDefaultState } from './index'
import { MutationTree } from 'vuex'
import { GuiState, GuiStateInitPayload } from '@/store/gui/types'
import { setDataDeep } from '@/plugins/helpers'

export const mutations = {
    reset(state) {
        Object.assign(state, getDefaultState())
    },

    setData(state, payload: GuiStateInitPayload) {
        setDataDeep(state, payload)
    },

    saveSetting(state, payload: { name: string; value: unknown }) {
        const nested = payload.name.split('.').reduceRight<unknown>((value, key) => ({ [key]: value }), payload.value)
        setDataDeep(state, nested)
    },
} satisfies MutationTree<GuiState>
