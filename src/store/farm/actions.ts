import Vue from 'vue'
import { ActionTree } from 'vuex'
import { FarmRegisterPrinterPayload, FarmState, FarmUpdatePrinterPayload } from '@/store/farm/types'
import { RootState } from '@/store/types'
import type { FarmPrinterMutations } from '@/store/mutationTypes'
import { printer } from '@/store/farm/printer'
import { destroyFarmClient } from '@/store/farm/printer/clients'

export const actions = {
    registerPrinter({ commit, dispatch }, payload: FarmRegisterPrinterPayload): void {
        const { id, hostname, port, path, settings } = payload
        if (this.hasModule(['farm', id])) return

        this.registerModule(['farm', id], printer)
        commit(`${id}/setId`, id)
        commit(`${id}/setSocket`, { hostname, port, path })
        if (settings) commit(`${id}/setSettings`, settings)

        dispatch(`${id}/connect`)
    },

    updatePrinter({ commit, dispatch }, payload: FarmUpdatePrinterPayload): void {
        const { id, hostname, port, path } = payload
        if (!this.hasModule(['farm', id])) return

        commit(`${id}/setSocket`, { hostname, port, path })
        dispatch(`${id}/connect`)
    },

    /** Connects all printers that wait for a login, if a login was stored in the meantime. */
    connectWithStoredLogin({ dispatch, getters, state }): void {
        Object.values(state)
            .filter(({ id, socket }) => {
                if (!socket.loginRequired) return false

                return Vue.$refreshTokenStorage.getRefreshToken(getters[`${id}/tokenStorageKey`]) !== null
            })
            .forEach(({ id }) => dispatch(`${id}/connect`))
    },

    unregisterPrinter(_context, id: string): void {
        if (!this.hasModule(['farm', id])) return

        destroyFarmClient(id)
        this.unregisterModule(['farm', id])
    },
} satisfies ActionTree<FarmState, RootState, FarmPrinterMutations>
