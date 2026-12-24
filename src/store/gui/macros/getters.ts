import { GetterTree } from 'vuex'
import { GuiMacrosMacrogroup, GuiMacrosState } from '@/store/gui/macros/types'
import { caseInsensitiveSort } from '@/plugins/helpers'
import { RootState } from '@/store/types'

export const getters = {
    getAllMacrogroups: (state): GuiMacrosMacrogroup[] => {
        const macrogroups: GuiMacrosMacrogroup[] = []

        Object.keys(state.macrogroups).forEach((id: string) => {
            macrogroups.push({ ...state.macrogroups[id], id })
        })

        return caseInsensitiveSort(macrogroups, 'name')
    },
} satisfies GetterTree<GuiMacrosState, RootState>
