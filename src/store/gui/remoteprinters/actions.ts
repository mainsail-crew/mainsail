import { ActionTree } from 'vuex'
import { RootState } from '@/store/types'
import { v4 as uuidv4 } from 'uuid'
import {
    GuiRemoteprintersState,
    GuiRemoteprintersStatePrinter,
    StoredRemotePrinter,
} from '@/store/gui/remoteprinters/types'
import { FarmRegisterPrinterPayload, FarmUpdatePrinterPayload } from '@/store/farm/types'
import type { mutations } from '@/store/gui/remoteprinters/mutations'

const LOG_PREFIX = '[GUI][REMOTEPRINTERS]'
const logDebug = (...args: unknown[]) => window.console.debug(LOG_PREFIX, ...args)
const logError = (...args: unknown[]) => window.console.error(LOG_PREFIX, ...args)

const DEFAULT_MOONRAKER_PORT = 7125

const toFarmPrinter = (id: string, printer: GuiRemoteprintersStatePrinter): FarmRegisterPrinterPayload => ({
    id,
    hostname: printer.hostname ?? '',
    port: printer.port,
    path: printer.path ?? '',
    settings: printer.settings ?? {},
})

export const actions = {
    reset({ commit, dispatch, state }): void {
        Object.keys(state.printers).forEach((id) => {
            dispatch('farm/unregisterPrinter', id, { root: true })
        })

        commit('reset')
    },

    async init({ commit, dispatch, state }, payload: Record<string, StoredRemotePrinter>): Promise<void> {
        dispatch('reset')

        const idsWithStringPort: string[] = []
        Object.entries(payload).forEach(([id, printer]) => {
            const port = printer.port === undefined ? DEFAULT_MOONRAKER_PORT : Number(printer.port)
            const value = { ...printer, port }

            // an invalid port stays invalid until the user corrects it
            if (!Number.isInteger(port) || port <= 0) {
                logError(`invalid port "${printer.port}" of the remote printer ${printer.hostname}`)
            } else if (typeof printer.port === 'string') {
                idsWithStringPort.push(id)
            }

            commit('save', { id, value })
            dispatch('farm/registerPrinter', toFarmPrinter(id, value), { root: true })
        })

        // Save the converted ports, so they are stored as numbers from now on. This is done after all printers
        // are loaded, because the local storage is always written with all printers.
        for (const id of idsWithStringPort) {
            await dispatch('upload', { id, value: state.printers[id] })
        }
    },

    async initFromLocalstorage({ dispatch, rootState }): Promise<void> {
        let value = rootState.configInstances ?? []
        if (rootState.instancesDB === 'browser') value = JSON.parse(localStorage.getItem('printers') ?? '{}')
        if (!Array.isArray(value)) return

        const printers = Object.fromEntries(value.map((printer) => [uuidv4(), printer as StoredRemotePrinter]))

        await dispatch('init', printers)
    },

    async upload(
        { commit, dispatch, rootState },
        payload: { id: string; value: GuiRemoteprintersStatePrinter }
    ): Promise<void> {
        const instancesDB = rootState.instancesDB ?? 'moonraker'

        switch (instancesDB) {
            case 'browser':
                commit('save', payload)
                await dispatch('uploadToLocalStore')
                break
            case 'moonraker':
                await dispatch('uploadToMoonraker', payload)
                break
            case 'json':
                logDebug("instancesDB 'json' is read-only, skipping upload")
                break
            default:
                logError(`Unknown instancesDB: ${instancesDB}`)
        }
    },

    async uploadToLocalStore({ state }): Promise<void> {
        const printers: GuiRemoteprintersStatePrinter[] = []

        Object.keys(state.printers).forEach((id: string) => {
            const printer = state.printers[id] ?? undefined
            if (!printer) return

            printers.push({
                hostname: printer.hostname,
                port: printer.port,
                name: printer.name,
                path: printer.path,
                settings: printer.settings,
            })
        })

        localStorage.setItem('printers', JSON.stringify(printers))
    },

    async uploadToMoonraker(
        { dispatch, state },
        payload: { id: string; value: GuiRemoteprintersStatePrinter }
    ): Promise<void> {
        const name = `remoteprinters.printers.${payload.id}`
        const printer = { ...(state.printers[payload.id] ?? {}), ...payload.value }
        // create a new object with only whitelisted properties to avoid writing unwanted properties to Moonraker
        const value = {
            hostname: printer.hostname,
            port: printer.port,
            path: printer.path,
            name: printer.name,
            settings: printer.settings,
        }

        await dispatch('gui/saveSetting', { name, value }, { root: true })
    },

    async store({ dispatch }, value: GuiRemoteprintersStatePrinter): Promise<void> {
        const id = uuidv4()

        await dispatch('upload', { id, value })
        dispatch('farm/registerPrinter', toFarmPrinter(id, value), { root: true })
    },

    async update(
        { dispatch, state },
        payload: { id: string; value: Partial<GuiRemoteprintersStatePrinter> }
    ): Promise<void> {
        const id = payload.id
        const oldPrinter = state.printers[payload.id] ?? {}
        const printer = { ...oldPrinter, ...payload.value }
        const needUpdateFarmPrinter =
            oldPrinter.hostname !== printer.hostname ||
            oldPrinter.port !== printer.port ||
            oldPrinter.path !== printer.path

        await dispatch('upload', { id, value: printer })

        if (needUpdateFarmPrinter) {
            const { hostname, port, path } = toFarmPrinter(id, printer)
            const farmPayload: FarmUpdatePrinterPayload = { id, hostname, port, path }
            dispatch('farm/updatePrinter', farmPayload, { root: true })
        }
    },

    async updateSettings(
        { dispatch },
        payload: { id: string; settings: GuiRemoteprintersStatePrinter['settings'] }
    ): Promise<void> {
        const id = payload.id
        const value = { settings: payload.settings }

        await dispatch('update', { id, value })
    },

    async delete({ commit, dispatch, rootState }, id: string): Promise<void> {
        commit('delete', id)
        dispatch('farm/unregisterPrinter', id, { root: true })

        const instancesDB = rootState.instancesDB ?? 'browser'
        switch (instancesDB) {
            case 'browser':
                await dispatch('uploadToLocalStore')
                break
            case 'moonraker':
                await dispatch('gui/deleteSetting', `remoteprinters.printers.${id}`, { root: true })
                break
            case 'json':
                logDebug("instancesDB 'json' is read-only, skipping delete")
                break
            default:
                logError(`Unknown instancesDB: ${instancesDB}`)
        }
    },
} satisfies ActionTree<GuiRemoteprintersState, RootState, typeof mutations>
