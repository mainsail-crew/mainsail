import { beforeEach, describe, expect, it, vi } from 'vitest'
import Vue from 'vue'
import Vuex, { Store } from 'vuex'
import { presets, getDefaultState } from '@/store/gui/presets'
import type { GuiPresetsState, GuiPresetsStatePreset } from '@/store/gui/presets/types'

Vue.use(Vuex)

const emitAndWait = vi.fn(async () => ({}))

const createStore = () =>
    new Store({
        modules: {
            presets: { ...presets, state: getDefaultState() },
        },
    })

const presetsState = (store: Store<unknown>) => (store.state as { presets: GuiPresetsState }).presets

const heater = (value: number) => ({ bool: true, type: 'heater' as const, value })

describe('gui/presets/actions', () => {
    beforeEach(() => {
        emitAndWait.mockClear()
        Vue.$socket = { emitAndWait } as unknown as typeof Vue.$socket
    })

    it('replaces an existing preset, so removed heaters disappear', async () => {
        const store = createStore()
        const preset: GuiPresetsStatePreset = {
            id: 'abc',
            name: 'PLA',
            gcode: '',
            values: { extruder: heater(200), heater_bed: heater(60) },
        }
        await store.dispatch('presets/updateOrCreate', preset)

        await store.dispatch('presets/updateOrCreate', { ...preset, values: { extruder: heater(210) } })

        const expected = { name: 'PLA', gcode: '', values: { extruder: heater(210) } }
        expect(presetsState(store).presets).toEqual({ abc: expected })
        expect(emitAndWait).toHaveBeenLastCalledWith('server.database.post_item', {
            namespace: 'mainsail',
            key: 'presets.presets.abc',
            value: expected,
        })
    })

    it('creates a new preset with a generated id', async () => {
        const store = createStore()

        await store.dispatch('presets/updateOrCreate', { name: 'PETG', gcode: '', values: {} })

        const ids = Object.keys(presetsState(store).presets)
        expect(ids).toHaveLength(1)
        expect(emitAndWait).toHaveBeenCalledWith('server.database.post_item', {
            namespace: 'mainsail',
            key: `presets.presets.${ids[0]}`,
            value: { name: 'PETG', gcode: '', values: {} },
        })
    })
})
