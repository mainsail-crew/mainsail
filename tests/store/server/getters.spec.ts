import { describe, expect, it, vi } from 'vitest'
import Vue from 'vue'
import Vuex, { Store } from 'vuex'
import { getDefaultState } from '@/store/server'
import { getters } from '@/store/server/getters'

vi.mock('@/plugins/i18n', () => ({ default: {} }))
vi.mock('@/plugins/router', () => ({ default: {} }))
Vue.use(Vuex)

const createStore = () => new Store({ modules: { server: { namespaced: true, state: getDefaultState, getters } } })

describe('server/getters', () => {
    it('returns null before host information and CPU readings arrive', () => {
        const store = createStore()
        expect(store.getters['server/hostStats']).toBeNull()
        expect(store.getters['server/cpuUsage']).toBeNull()
    })

    it('returns a fallback for missing config sections and values', () => {
        const store = createStore()
        expect(store.getters['server/getConfigSection']('missing')).toBeNull()
        expect(store.getters['server/getConfigValue']('missing', 'port', 7125)).toBe(7125)
    })

    it('excludes unknown throttle flags and formats known flags for translation', () => {
        const state = getDefaultState()
        state.throttled_state.flags = ['?', 'Under-Voltage Detected']
        const store = new Store({ modules: { server: { namespaced: true, state, getters } } })
        expect(store.getters['server/throttledStateFlags']).toEqual(['UnderVoltageDetected'])
        expect(state.throttled_state.flags).toHaveLength(2)
    })
})
