import { describe, expect, it, vi } from 'vitest'
import Vue from 'vue'
import Vuex, { Store } from 'vuex'
import { actions } from '@/store/actions'
import { getters } from '@/store/socket/getters'
import { mutations } from '@/store/socket/mutations'
import type { RootState } from '@/store/types'

vi.mock('@/plugins/router', () => ({ default: {} }))

Vue.use(Vuex)

describe('actions', () => {
    describe('importConfigJson', () => {
        it('uses the path of the config.json for the url of Moonraker', async () => {
            const store = new Store({
                actions,
                modules: {
                    socket: {
                        namespaced: true,
                        state: { hostname: 'localhost', port: 80, path: '', protocol: 'ws' },
                        getters,
                        mutations,
                    },
                },
            } as unknown as ConstructorParameters<typeof Store<RootState>>[0])

            await store.dispatch('importConfigJson', { hostname: 'voron.local', port: 7125, path: '/moonraker' })

            expect(store.getters['socket/getWebsocketUrl']).toBe('ws://voron.local:7125/moonraker/websocket')
        })
    })
})
