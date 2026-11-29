import { beforeEach, describe, expect, it, vi } from 'vitest'
import Vue from 'vue'
import Vuex, { Store } from 'vuex'
import { getDefaultState, updateManager } from '@/store/server/updateManager'
import type { ServerUpdateManagerState, ServerUpdateManagerStateGitRepo } from '@/store/server/updateManager/types'
import type { UpdateManagerResponseNotification } from '@/types/moonraker/UpdateManagerRPC'
import { WebSocketClosedError } from '@/plugins/jsonRpcSocket'
import { commit, gitRepoStatus, netStatus, updateStatus } from './fixtures'

Vue.use(Vuex)

type Responder = (params: Record<string, unknown>) => unknown

let responders: Record<string, Responder>
const emitAndWait = vi.fn<(method: string, params?: Record<string, unknown>, options?: unknown) => Promise<unknown>>(
    async (method, params = {}) => {
        const responder = responders[method]
        if (!responder) throw { code: -32601, message: `Method not found: ${method}` }

        return responder(params)
    }
)
const windowStub = { console: { error: vi.fn(), debug: vi.fn() } }
const addFailedInitComponent = vi.fn()

const createStore = () =>
    new Store({
        actions: {
            'server/addFailedInitComponent': (_, component: string) => addFailedInitComponent(component),
        },
        modules: {
            updateManager: { ...updateManager, state: getDefaultState() },
        },
    })

const updateManagerState = (store: Store<unknown>) =>
    (store.state as { updateManager: ServerUpdateManagerState }).updateManager

const response = (message: string, complete = false): UpdateManagerResponseNotification => ({
    application: 'klipper',
    proc_id: 1,
    message,
    complete,
})

describe('server/updateManager/actions', () => {
    beforeEach(() => {
        emitAndWait.mockClear()
        addFailedInitComponent.mockClear()
        windowStub.console.error.mockClear()
        Vue.$socket = { emitAndWait } as unknown as typeof Vue.$socket
        vi.stubGlobal('window', windowStub)

        responders = {
            'machine.update.status': () => updateStatus(),
            'machine.update.refresh': () => updateStatus({ github_requests_remaining: 50 }),
            'machine.update.klipper': () => 'ok',
            'machine.update.moonraker': () => 'ok',
            'machine.update.system': () => 'ok',
            'machine.update.client': () => 'ok',
            'machine.update.full': () => 'ok',
            'machine.update.recover': () => 'ok',
        }
    })

    it('loads the status on init', async () => {
        responders['machine.update.status'] = () =>
            updateStatus({
                version_info: {
                    system: { package_count: 1, package_list: ['libc'] },
                    klipper: gitRepoStatus('klipper', { commits_behind: [commit('a', '1644534721')] }),
                    mainsail: netStatus('mainsail'),
                },
            })
        const store = createStore()

        await store.dispatch('updateManager/init')

        const state = updateManagerState(store)
        expect(emitAndWait).toHaveBeenCalledWith('machine.update.status')
        expect(state).toMatchObject({ busy: false, github_rate_limit: 60, github_requests_remaining: 57 })
        expect(state.software.map((entry) => entry.name)).toEqual(['klipper', 'mainsail'])
        expect((state.software[0] as ServerUpdateManagerStateGitRepo).commits_behind[0].date).toBe(1644534721)
        expect(state.system).toEqual({ package_count: 1, package_list: ['libc'] })
    })

    it('reports a failed init component when Moonraker answers init with an error', async () => {
        responders = {}
        const store = createStore()

        await expect(store.dispatch('updateManager/init')).resolves.toBeUndefined()
        expect(updateManagerState(store).software).toEqual([])
        expect(windowStub.console.error).toHaveBeenCalled()
        expect(addFailedInitComponent).toHaveBeenCalledWith('update_manager')
    })

    it('propagates non RPC errors on init to the caller', async () => {
        responders['machine.update.status'] = () => {
            throw new WebSocketClosedError()
        }
        const store = createStore()

        await expect(store.dispatch('updateManager/init')).rejects.toBeInstanceOf(WebSocketClosedError)
        expect(addFailedInitComponent).not.toHaveBeenCalled()
    })

    it('replaces the status on notify_update_refreshed', async () => {
        const store = createStore()
        await store.dispatch('updateManager/init')

        await store.dispatch(
            'updateManager/notifyUpdateRefreshed',
            updateStatus({ busy: true, version_info: { crowsnest: netStatus('crowsnest') } })
        )

        const state = updateManagerState(store)
        expect(state.busy).toBe(true)
        expect(state.software.map((entry) => entry.name)).toEqual(['crowsnest'])
        expect(state.system).toBeNull()
    })

    it('collects update responses and reloads the status when the update is complete', async () => {
        const store = createStore()

        await store.dispatch('updateManager/notifyUpdateResponse', response('Updating...'))
        expect(emitAndWait).not.toHaveBeenCalled()

        await store.dispatch('updateManager/notifyUpdateResponse', response('Done', true))

        const state = updateManagerState(store)
        expect(state.updateResponse.complete).toBe(true)
        expect(state.updateResponse.messages.map((entry) => entry.message)).toEqual(['Updating...', 'Done'])
        expect(emitAndWait).toHaveBeenCalledWith('machine.update.status')
        expect(state.software).toHaveLength(2)
    })

    it('logs errors when reloading the status after an update fails', async () => {
        responders = {}
        const store = createStore()

        await expect(
            store.dispatch('updateManager/notifyUpdateResponse', response('Done', true))
        ).resolves.toBeUndefined()
        expect(windowStub.console.error).toHaveBeenCalled()
    })

    it('completes a pending update response when Moonraker is no longer busy', async () => {
        const store = createStore()
        await store.dispatch('updateManager/notifyUpdateResponse', response('Restarting Moonraker...'))

        await store.dispatch('updateManager/fetchStatus')

        expect(updateManagerState(store).updateResponse).toMatchObject({ application: 'klipper', complete: true })
    })

    it('keeps a pending update response while Moonraker is busy', async () => {
        const store = createStore()
        await store.dispatch('updateManager/notifyUpdateResponse', response('Updating...'))

        await store.dispatch('updateManager/notifyUpdateRefreshed', updateStatus({ busy: true }))

        expect(updateManagerState(store).updateResponse.complete).toBe(false)
    })

    it('refreshes the status via machine.update.refresh', async () => {
        const store = createStore()

        await store.dispatch('updateManager/refresh')

        expect(emitAndWait).toHaveBeenCalledWith('machine.update.refresh')
        expect(updateManagerState(store).github_requests_remaining).toBe(50)
    })

    it('refreshes via machine.update.status when Moonraker does not know machine.update.refresh', async () => {
        delete responders['machine.update.refresh']
        responders['machine.update.status'] = () => updateStatus({ github_requests_remaining: 40 })
        const store = createStore()

        await store.dispatch('updateManager/refresh')

        expect(emitAndWait).toHaveBeenCalledWith('machine.update.refresh')
        expect(emitAndWait).toHaveBeenCalledWith('machine.update.status', { refresh: true })
        expect(updateManagerState(store).github_requests_remaining).toBe(40)
    })

    it('propagates refresh errors to the caller', async () => {
        responders['machine.update.refresh'] = () => {
            throw { code: 503, message: 'Server is busy, cannot perform refresh' }
        }
        const store = createStore()

        await expect(store.dispatch('updateManager/refresh')).rejects.toMatchObject({ code: 503 })
        expect(emitAndWait).not.toHaveBeenCalledWith('machine.update.status', { refresh: true })
    })

    it.each([
        ['klipper', 'machine.update.klipper', undefined],
        ['moonraker', 'machine.update.moonraker', undefined],
        ['system', 'machine.update.system', undefined],
        ['mainsail', 'machine.update.client', { name: 'mainsail' }],
    ])('upgrades %s via %s', async (name, method, params) => {
        const store = createStore()

        await store.dispatch('updateManager/upgrade', name)

        expect(emitAndWait).toHaveBeenCalledTimes(1)
        expect(emitAndWait.mock.calls[0][0]).toBe(method)
        expect(emitAndWait.mock.calls[0][1]).toEqual(params)
    })

    it('propagates upgrade errors to the caller', async () => {
        responders['machine.update.client'] = () => {
            throw { code: 503, message: 'Update Refused: Klippy is printing' }
        }
        const store = createStore()

        await expect(store.dispatch('updateManager/upgrade', 'mainsail')).rejects.toMatchObject({ code: 503 })
    })

    it('upgrades all software', async () => {
        const store = createStore()

        await store.dispatch('updateManager/upgradeAll')

        expect(emitAndWait).toHaveBeenCalledWith('machine.update.full')
    })

    it('recovers a repo', async () => {
        const store = createStore()

        await store.dispatch('updateManager/recover', { name: 'klipper', hard: true })

        expect(emitAndWait).toHaveBeenCalledWith('machine.update.recover', { name: 'klipper', hard: true })
    })

    it('resets the update response', async () => {
        const store = createStore()
        await store.dispatch('updateManager/notifyUpdateResponse', response('Updating...'))

        await store.dispatch('updateManager/resetUpdateResponse')

        expect(updateManagerState(store).updateResponse).toEqual({ application: '', complete: true, messages: [] })
    })
})
