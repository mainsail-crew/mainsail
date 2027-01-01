import { GetterTree } from 'vuex'
import { GuiRemoteprintersPrinter, GuiRemoteprintersState } from '@/store/gui/remoteprinters/types'
import { caseInsensitiveSort } from '@/plugins/helpers'
import { RootState } from '@/store/types'

export const getters = {
    getRemoteprinters: (state, _getters, _rootState, rootGetters): GuiRemoteprintersPrinter[] => {
        const printers: GuiRemoteprintersPrinter[] = []

        Object.keys(state.printers).forEach((id: string) => {
            const socket = { ...rootGetters['farm/printerSocket'](id) }

            printers.push({ ...state.printers[id], id, socket })
        })

        return caseInsensitiveSort(printers, 'hostname')
    },
} satisfies GetterTree<GuiRemoteprintersState, RootState>
