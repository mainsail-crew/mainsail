import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import Vue from 'vue'
import Vuex, { Store } from 'vuex'
import { remoteprinters, getDefaultState } from '@/store/gui/remoteprinters'
import type { GuiRemoteprintersState } from '@/store/gui/remoteprinters/types'
import type { FarmRegisterPrinterPayload } from '@/store/farm/types'
import type { RootState } from '@/store/types'

Vue.use(Vuex)

const registerPrinter = vi.fn<(payload: FarmRegisterPrinterPayload) => void>()
const saveSetting = vi.fn<(payload: { name: string; value: unknown }) => void>()
const windowStub = { console: { debug: vi.fn(), error: vi.fn() } }
let localStorageItems: Record<string, string>

const createStore = (instancesDB: RootState['instancesDB'], configInstances: unknown[] = []) =>
    new Store({
        state: { instancesDB, configInstances } as RootState,
        modules: {
            remoteprinters: { ...remoteprinters, state: getDefaultState() },
            farm: {
                namespaced: true,
                actions: {
                    registerPrinter: (_, payload) => registerPrinter(payload),
                    unregisterPrinter: () => undefined,
                },
            },
            gui: {
                namespaced: true,
                actions: { saveSetting: (_, payload) => saveSetting(payload) },
            },
        },
    })

const printers = (store: Store<RootState>) =>
    Object.values((store.state as unknown as { remoteprinters: GuiRemoteprintersState }).remoteprinters.printers)

describe('gui/remoteprinters/actions', () => {
    beforeEach(() => {
        registerPrinter.mockClear()
        saveSetting.mockClear()
        windowStub.console.error.mockClear()
        localStorageItems = {}
        vi.stubGlobal('window', windowStub)
        vi.stubGlobal('localStorage', {
            getItem: (key: string) => localStorageItems[key] ?? null,
            setItem: (key: string, value: string) => (localStorageItems[key] = value),
        })
    })

    afterEach(() => {
        vi.unstubAllGlobals()
    })

    describe('init', () => {
        it('registers the stored printers in the farm', async () => {
            const store = createStore('moonraker')

            await store.dispatch('remoteprinters/init', {
                a: { hostname: 'voron.local', port: 7125, path: '/moonraker' },
            })

            expect(registerPrinter).toHaveBeenCalledWith({
                id: 'a',
                hostname: 'voron.local',
                port: 7125,
                path: '/moonraker',
                settings: {},
            })
            expect(saveSetting).not.toHaveBeenCalled()
        })

        it('converts the string ports of older versions and saves them in the Moonraker database', async () => {
            const store = createStore('moonraker')

            await store.dispatch('remoteprinters/init', {
                a: { hostname: 'voron.local', port: '7125', path: '/', name: 'Voron' },
                b: { hostname: 'ender.local', port: 7125 },
            })

            expect(printers(store).map((printer) => printer.port)).toEqual([7125, 7125])
            expect(registerPrinter.mock.calls[0][0].port).toBe(7125)
            expect(saveSetting.mock.calls).toEqual([
                [
                    {
                        name: 'remoteprinters.printers.a',
                        value: { hostname: 'voron.local', port: 7125, path: '/', name: 'Voron', settings: undefined },
                    },
                ],
            ])
        })

        it("doesn't save an invalid port", async () => {
            const store = createStore('moonraker')

            await store.dispatch('remoteprinters/init', { a: { hostname: 'voron.local', port: 'abc' } })

            expect(saveSetting).not.toHaveBeenCalled()
            expect(windowStub.console.error).toHaveBeenCalledWith(
                '[GUI][REMOTEPRINTERS]',
                'invalid port "abc" of the remote printer voron.local'
            )
        })
    })

    describe('initFromLocalstorage', () => {
        it('converts the string ports of older versions and saves all printers in the local storage', async () => {
            localStorageItems.printers = JSON.stringify([
                { hostname: 'voron.local', port: '7125' },
                { hostname: 'ender.local', port: 7130 },
            ])
            const store = createStore('browser')

            await store.dispatch('remoteprinters/initFromLocalstorage')

            expect(printers(store).map((printer) => printer.port)).toEqual([7125, 7130])
            expect(JSON.parse(localStorageItems.printers)).toEqual([
                { hostname: 'voron.local', port: 7125 },
                { hostname: 'ender.local', port: 7130 },
            ])
        })

        it('uses the default Moonraker port for config.json instances without a port', async () => {
            const store = createStore('json', [{ hostname: 'voron.local' }, { hostname: 'ender.local', port: '7130' }])

            await store.dispatch('remoteprinters/initFromLocalstorage')

            expect(printers(store).map((printer) => printer.port)).toEqual([7125, 7130])
            expect(registerPrinter.mock.calls.map(([payload]) => payload.port)).toEqual([7125, 7130])
            expect(localStorageItems).toEqual({})
        })
    })
})
