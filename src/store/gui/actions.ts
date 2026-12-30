import Vue from 'vue'
import { ActionTree } from 'vuex'
import { GuiState, GuiStateInitPayload, GuiViewport } from '@/store/gui/types'
import { RootState } from '@/store/types'
import { getDefaultState } from './index'
import { excludeKeys, themeDir } from '@/store/variables'
import { deletePath, isRecord } from '@/plugins/helpers'
import { isJsonRpcError, JsonRpcError, NAMESPACE_NOT_FOUND } from '@/types/moonraker'
import type { mutations } from '@/store/gui/mutations'

const LOG_PREFIX = '[GUI]'
const logDebug = (...args: unknown[]) => window.console.debug(LOG_PREFIX, ...args)
const logError = (...args: unknown[]) => window.console.error(LOG_PREFIX, ...args)

export const actions = {
    reset({ commit, dispatch }) {
        commit('reset')

        dispatch('console/reset')
        dispatch('gcodehistory/reset')
        dispatch('heightmap/reset')
        dispatch('macros/reset')
        dispatch('maintenance/reset')
        dispatch('miscellaneous/reset')
        dispatch('navigation/reset')
        dispatch('notifications/reset')
        dispatch('presets/reset')
        dispatch('webcams/reset')
    },

    async init({ commit, dispatch, rootGetters, rootState }): Promise<void> {
        logDebug('init')

        const values: GuiStateInitPayload = await (async () => {
            try {
                const payload = await Vue.$socket.request('server.database.get_item', { namespace: 'mainsail' })
                return (payload?.value ?? {}) as GuiStateInitPayload
            } catch (e) {
                if (!isJsonRpcError(e) || e.code !== NAMESPACE_NOT_FOUND) {
                    const message = (e as JsonRpcError).message || 'Unknown error'
                    logError('Error while fetching mainsail namespace', message)
                    throw e
                }

                logDebug('create Mainsail namespace')
                let defaultValues: GuiStateInitPayload
                try {
                    defaultValues = (await this.dispatch('gui/getDefaults')) as GuiStateInitPayload
                } catch (e) {
                    logError('Failed to load theme defaults, seeding empty namespace', e)
                    defaultValues = {}
                }

                defaultValues.initVersion = rootGetters['getVersion']

                await dispatch('restoreValues', defaultValues)
                return defaultValues
            }
        })()

        if ('remoteprinters' in values) {
            if (rootState.instancesDB === 'moonraker') {
                await dispatch('remoteprinters/init', values.remoteprinters?.printers ?? {})
            }
            delete values.remoteprinters
        }

        for (const key of excludeKeys) {
            const parts = key.split('.')
            let value: unknown = values

            for (const part of parts) {
                if (!isRecord(value)) break
                value = value[part]
            }

            if (value === undefined || value === null) continue

            logDebug(`remove ${key} from gui namespace`)
            await dispatch('deleteSetting', key)
            deletePath(values, key)
        }

        // Older versions stored camelCase color schemes (e.g. 'grayScale'); COLOR_SCHEMES uses lowercase names.
        const heightmapValues = (values as Record<string, unknown>).heightmap
        if (isRecord(heightmapValues) && typeof heightmapValues.activecolorscheme === 'string') {
            heightmapValues.activecolorscheme = heightmapValues.activecolorscheme.toLowerCase()
        }

        commit('setData', values)

        await dispatch('gui/maintenance/init', undefined, { root: true }).catch((error) => {
            if (!isJsonRpcError(error)) throw error
            logError('maintenance init failed', error.message)
        })

        await dispatch('gui/webcams/init', undefined, { root: true })
    },

    async getDefaults({ rootGetters }) {
        const urlDefaultJson =
            rootGetters['socket/getUrl'] + '/server/files/config/' + themeDir + '/default.json?time=' + Date.now()

        const response = await fetch(urlDefaultJson)
        const defaults: Record<string, unknown> & { error?: { code?: number; message?: string } } =
            await response.json()

        if (defaults.error?.code === 404) {
            logDebug('default.json not found')
            return {}
        }

        if (defaults.error) {
            throw new Error(`Failed to load default.json: ${defaults.error.message ?? 'Unknown error'}`)
        }

        return defaults
    },

    async restoreValues(_, values: Record<string, unknown>) {
        const keys = Object.keys(values)

        // these keys are handled separately, because they are in their own namespaces and not a child of mainsail
        const ownNamespaces = ['timelapse', 'webcams']
        const ownNamespaceKeys = keys.filter((key) => ownNamespaces.includes(key))
        const mainsailKeys = keys.filter((key) => !ownNamespaces.includes(key))

        for (const key of ownNamespaceKeys) {
            const namespaceValue = values[key]
            if (!isRecord(namespaceValue)) continue

            for (const subKey of Object.keys(namespaceValue)) {
                await Vue.$socket.request('server.database.post_item', {
                    namespace: key,
                    key: subKey,
                    value: namespaceValue[subKey],
                })
            }
        }

        for (const key of mainsailKeys) {
            const value = values[key]
            await Vue.$socket.request('server.database.post_item', { namespace: 'mainsail', key, value })
        }
    },

    async saveSetting({ commit }, payload: { name: string; value: unknown }) {
        commit('saveSetting', payload)
        if (excludeKeys.includes(payload.name)) return

        await Vue.$socket.request('server.database.post_item', {
            namespace: 'mainsail',
            key: payload.name,
            value: payload.value,
        })
    },

    async deleteSetting(_, key: string) {
        await Vue.$socket.request('server.database.delete_item', { namespace: 'mainsail', key })
    },

    async resetMoonrakerDB(_, payload: string[]) {
        const defaults = await this.dispatch('gui/getDefaults')

        for (const key of payload) {
            if (['maintenance', 'timelapse', 'webcams'].includes(key)) {
                const objects = await Vue.$socket.request('server.database.get_item', { namespace: key })

                if (objects?.value) {
                    for (const item of Object.keys(objects?.value)) {
                        await Vue.$socket.request('server.database.delete_item', { namespace: key, key: item })
                    }
                }

                if (!(key in defaults)) continue

                const namespaceDefaults = defaults[key]
                if (!isRecord(namespaceDefaults)) continue

                for (const key2 of Object.keys(namespaceDefaults)) {
                    await Vue.$socket.request('server.database.post_item', {
                        namespace: key,
                        key: key2,
                        value: namespaceDefaults[key2],
                    })
                }

                continue
            }

            if (key === 'history_jobs') {
                await Vue.$socket.request('server.history.delete_job', { all: true })
                continue
            }

            if (key === 'history_totals') {
                await Vue.$socket.request('server.history.reset_totals')
                continue
            }

            await Vue.$socket.request('server.database.delete_item', { namespace: 'mainsail', key })

            if (!(key in defaults)) continue

            await Vue.$socket.request('server.database.post_item', {
                namespace: 'mainsail',
                key: key,
                value: defaults[key],
            })
        }

        window.location.reload()
    },

    async backupMoonrakerDB(_, payload: string[]) {
        const backup: Record<string, Record<string, unknown>> = {}

        const mainsailDb = (await Vue.$socket
            .request('server.database.get_item', { namespace: 'mainsail' })
            .then((res) => res.value ?? {})) as Record<string, unknown>

        for (const key of payload) {
            if (['timelapse', 'webcams'].includes(key)) {
                const result = await Vue.$socket.request('server.database.get_item', { namespace: key })
                if (result?.value) backup[key] = { ...result.value }

                continue
            }

            const mainsailValue = mainsailDb[key]
            if (!isRecord(mainsailValue)) continue

            backup[key] = { ...mainsailValue }

            excludeKeys
                .filter((excludeKey) => excludeKey.startsWith(key + '.'))
                .forEach((excludeKey) => {
                    deletePath(backup[key], excludeKey.substring(key.length + 1))
                })
        }

        const element = document.createElement('a')
        element.setAttribute('href', 'data:text/plain;charset=utf-8,' + encodeURIComponent(JSON.stringify(backup)))
        element.setAttribute('download', 'backup-mainsail.json')
        element.style.display = 'none'
        document.body.appendChild(element)
        element.click()

        document.body.removeChild(element)
    },

    async restoreMoonrakerDB(
        _,
        payload: { dbCheckboxes: string[]; restoreObjects: Record<string, Record<string, unknown>> }
    ) {
        const namespacesArray = await Vue.$socket.request('server.database.list').then((res) => res.namespaces ?? [])

        let mainsailArray: string[] = []
        if (namespacesArray.includes('mainsail')) {
            mainsailArray = await Vue.$socket
                .request('server.database.get_item', { namespace: 'mainsail' })
                .then((res) => Object.keys(res.value ?? {}))
        }

        for (const key of payload.dbCheckboxes) {
            if (['timelapse', 'webcams'].includes(key)) {
                if (namespacesArray.includes(key)) {
                    const objects = await Vue.$socket.request('server.database.get_item', { namespace: key })
                    for (const item of Object.keys(objects.value ?? {})) {
                        await Vue.$socket.request('server.database.delete_item', { namespace: key, key: item })
                    }
                }

                for (const key2 of Object.keys(payload.restoreObjects[key])) {
                    const value = payload.restoreObjects[key][key2]
                    await Vue.$socket.request('server.database.post_item', {
                        namespace: key,
                        key: key2,
                        value,
                    })
                }

                continue
            }

            if (mainsailArray.includes(key)) {
                await Vue.$socket.request('server.database.delete_item', { namespace: 'mainsail', key })
            }

            await Vue.$socket.request('server.database.post_item', {
                namespace: 'mainsail',
                key,
                value: payload.restoreObjects[key],
            })
        }

        window.location.reload()
    },

    saveExpandPanel({ dispatch, state }, payload: { name: string; viewport: GuiViewport; value: boolean }) {
        const array = [...state.dashboard.nonExpandPanels[payload.viewport]]
        const index = array.indexOf(payload.name)

        if (!payload.value && index === -1) array.push(payload.name)
        else if (payload.value && index !== -1) array.splice(index, 1)

        dispatch('saveSetting', {
            name: `dashboard.nonExpandPanels.${payload.viewport}`,
            value: array,
        })
    },

    resetLayout({ dispatch }, name: keyof GuiState['dashboard']) {
        const defaultState = getDefaultState()
        dispatch('saveSetting', {
            name: `dashboard.${name}`,
            value: defaultState.dashboard[name] ?? [],
        })
    },

    updateGcodeviewerCache({ dispatch, state }, payload: Record<string, unknown>) {
        const klipperCache = (state.gcodeViewer.klipperCache as Record<string, unknown>) ?? {}

        Object.keys(payload).forEach((key) => {
            const value = payload[key]
            const oldValue = key in klipperCache ? klipperCache[key] : null

            if (JSON.stringify(value) !== JSON.stringify(oldValue))
                dispatch('saveSetting', { name: `gcodeViewer.klipperCache.${key}`, value })
        })
    },

    setChartData({ dispatch, state }, payload: { objectName: string; dataset: string; value: boolean | string }) {
        const value: Record<string, unknown> = { ...(state.view.tempchart.datasetSettings[payload.objectName] ?? {}) }
        value[payload.dataset] = payload.value

        dispatch('saveSetting', { name: `view.tempchart.datasetSettings.${payload.objectName}`, value })
    },

    setChartDataAdditionalSensorStatus(
        { dispatch, state },
        payload: { objectName: string; dataset: string; value: boolean }
    ) {
        const value: Record<string, unknown> = {
            ...(state.view.tempchart.datasetSettings[payload.objectName]?.additionalSensors ?? {}),
        }
        value[payload.dataset] = payload.value

        dispatch('saveSetting', {
            name: `view.tempchart.datasetSettings.${payload.objectName}.additionalSensors`,
            value,
        })
    },
    async addPinnedFile({ commit, dispatch, state }, filename: string) {
        const previous = state.view.gcodefiles.pinnedFiles ?? []
        if (previous.includes(filename)) return

        try {
            await dispatch('saveSetting', {
                name: 'view.gcodefiles.pinnedFiles',
                value: [filename, ...previous],
            })
        } catch (error) {
            commit('saveSetting', { name: 'view.gcodefiles.pinnedFiles', value: previous })
            throw error
        }
    },

    async removePinnedFile({ commit, dispatch, state }, filename: string) {
        const previous = state.view.gcodefiles.pinnedFiles ?? []
        if (!previous.includes(filename)) return

        try {
            await dispatch('saveSetting', {
                name: 'view.gcodefiles.pinnedFiles',
                value: previous.filter((path) => path !== filename),
            })
        } catch (error) {
            commit('saveSetting', { name: 'view.gcodefiles.pinnedFiles', value: previous })
            throw error
        }
    },

    async removePinnedFilesByPrefix({ commit, dispatch, state }, prefix: string) {
        const previous = state.view.gcodefiles.pinnedFiles ?? []
        const dirPrefix = prefix.endsWith('/') ? prefix : `${prefix}/`
        const next = previous.filter((path) => path !== prefix && !path.startsWith(dirPrefix))
        if (next.length === previous.length) return

        try {
            await dispatch('saveSetting', {
                name: 'view.gcodefiles.pinnedFiles',
                value: next,
            })
        } catch (error) {
            commit('saveSetting', { name: 'view.gcodefiles.pinnedFiles', value: previous })
            throw error
        }
    },
} satisfies ActionTree<GuiState, RootState, typeof mutations>
