import { beforeEach, describe, expect, it, vi } from 'vitest'
import Vue from 'vue'
import Vuex, { Store } from 'vuex'
import { actions } from '@/store/gui/actions'
import { mutations } from '@/store/gui/mutations'
import { gui, getDefaultState } from '@/store/gui'
import { heightmap, getDefaultState as getHeightmapDefaultState } from '@/store/gui/heightmap'
import type { GuiHeightmapState } from '@/store/gui/heightmap/types'
import type { RootState } from '@/store/types'
import { WebSocketTimeoutError } from '@/plugins/jsonRpcSocket'

Vue.use(Vuex)

let namespaceValue: Record<string, unknown>
const emitAndWait = vi.fn(async () => ({ value: namespaceValue }))
const windowStub = { console: { debug: vi.fn(), error: vi.fn() } }
const maintenanceInit = vi.fn()

const createStore = () =>
    new Store({
        state: { instancesDB: 'moonraker' } as RootState,
        modules: {
            gui: {
                namespaced: true,
                state: getDefaultState(),
                actions,
                mutations,
                modules: {
                    heightmap: { ...heightmap, state: getHeightmapDefaultState() },
                    maintenance: { namespaced: true, actions: { init: () => maintenanceInit() } },
                    webcams: { namespaced: true, actions: { init: () => undefined } },
                },
            },
        },
    })

const heightmapState = (store: Store<unknown>) =>
    (store.state as { gui: { heightmap: GuiHeightmapState } }).gui.heightmap

describe('gui/actions init', () => {
    beforeEach(() => {
        emitAndWait.mockClear()
        maintenanceInit.mockReset()
        namespaceValue = {}
        Vue.$socket = { emitAndWait } as unknown as typeof Vue.$socket
        vi.stubGlobal('window', windowStub)
    })

    it('normalizes the legacy "grayScale" heightmap color scheme', async () => {
        namespaceValue = { heightmap: { activecolorscheme: 'grayScale' } }
        const store = createStore()

        await store.dispatch('gui/init')

        expect(heightmapState(store).activecolorscheme).toBe('grayscale')
        expect(store.getters['gui/heightmap/getActiveColorSchemeList']).toEqual(['#ffffff', '#000000'])
    })

    it('continues without maintenance entries if Moonraker rejects the maintenance init', async () => {
        maintenanceInit.mockRejectedValue({ code: 400, message: 'Bad request' })

        await expect(createStore().dispatch('gui/init')).resolves.toBeUndefined()
    })

    it('propagates other errors of the maintenance init', async () => {
        const error = new WebSocketTimeoutError('server.database.get_item')
        maintenanceInit.mockRejectedValue(error)

        await expect(createStore().dispatch('gui/init')).rejects.toBe(error)
    })
})

describe('gui/actions reset', () => {
    it('clears the entries of all sub modules', async () => {
        const store = new Store({ modules: { gui: { ...gui, actions, mutations, state: getDefaultState() } } })
        store.commit('gui/setData', {
            maintenance: { entries: { a: { name: 'Belts' } } },
            miscellaneous: { entries: { b: { name: 'Light' } } },
            navigation: { entries: [{ title: 'Docs' }] },
        })

        await store.dispatch('gui/reset')

        const state = store.state as {
            gui: Record<'maintenance' | 'miscellaneous' | 'navigation', { entries: unknown }>
        }
        expect(state.gui.maintenance.entries).toEqual({})
        expect(state.gui.miscellaneous.entries).toEqual({})
        expect(state.gui.navigation.entries).toEqual([])
    })
})
