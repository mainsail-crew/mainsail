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

    it('lists CAN interfaces without a details key, if the system info does not know them', () => {
        const state = getDefaultState()
        const stats = {
            rx_bytes: 1,
            tx_bytes: 2,
            rx_packets: 0,
            tx_packets: 0,
            rx_errs: 0,
            tx_errs: 0,
            rx_drop: 0,
            tx_drop: 0,
            bandwidth: 3,
        }
        const eth0 = { mac_address: '00:11:22:33:44:55', ip_addresses: [] }
        state.network_stats = { lo: stats, eth0: stats, can0: stats, docker0: stats }
        state.system_info = { network: { eth0 } } as unknown as typeof state.system_info
        const store = new Store({ modules: { server: { namespaced: true, state, getters } } })

        const interfaces = store.getters['server/networkInterfaces']

        expect(Object.keys(interfaces)).toEqual(['eth0', 'can0'])
        expect(interfaces.eth0.details).toEqual(eth0)
        expect('details' in interfaces.can0).toBe(false)
    })

    it('excludes unknown throttle flags and formats known flags for translation', () => {
        const state = getDefaultState()
        state.throttled_state.flags = ['?', 'Under-Voltage Detected']
        const store = new Store({ modules: { server: { namespaced: true, state, getters } } })
        expect(store.getters['server/throttledStateFlags']).toEqual(['UnderVoltageDetected'])
        expect(state.throttled_state.flags).toHaveLength(2)
    })
})
