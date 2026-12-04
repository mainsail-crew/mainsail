import { beforeEach, describe, expect, it, vi } from 'vitest'
import Vue from 'vue'
import Vuex, { Store } from 'vuex'
import { webcams, getDefaultState } from '@/store/gui/webcams'
import { WebSocketTimeoutError } from '@/plugins/jsonRpcSocket'

vi.mock('@/plugins/i18n', () => ({ default: { t: (key: string) => key } }))

Vue.use(Vuex)

const emitAndWait = vi.fn()
const windowStub = { console: { debug: vi.fn(), error: vi.fn() } }

const createStore = () =>
    new Store({
        modules: {
            webcams: { ...webcams, state: getDefaultState() },
            socket: { namespaced: true, actions: { setInitializationStep: () => undefined } },
        },
    })

describe('gui/webcams/actions init', () => {
    beforeEach(() => {
        emitAndWait.mockReset()
        Vue.$socket = { emitAndWait } as unknown as typeof Vue.$socket
        vi.stubGlobal('window', windowStub)
    })

    it('continues without webcams if Moonraker rejects the request', async () => {
        emitAndWait.mockRejectedValue({ code: -32601, message: 'Method not found' })

        await expect(createStore().dispatch('webcams/init')).resolves.toBeUndefined()
    })

    it('propagates other errors', async () => {
        const error = new WebSocketTimeoutError('server.webcams.list')
        emitAndWait.mockRejectedValue(error)

        await expect(createStore().dispatch('webcams/init')).rejects.toBe(error)
    })
})
