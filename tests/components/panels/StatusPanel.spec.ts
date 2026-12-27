// @vitest-environment jsdom
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import en from '@/locales/en.json'
import Vue, { type VueConstructor } from 'vue'
import Vuex, { Store } from 'vuex'
import vuetify from '@/plugins/vuetify'
import i18n from '@/plugins/i18n'
import { WebSocketClient } from '@/plugins/webSocketClient'
import { actions } from '@/store/socket/actions'
import { mutations } from '@/store/socket/mutations'
import type { RootState } from '@/store/types'
import StatusPanel from '@/components/panels/StatusPanel.vue'

const request = vi.hoisted(() => vi.fn())
vi.mock('@/plugins/jsonRpcSocket', () => ({
    JsonRpcSocket: class {
        request = request
    },
}))

const stub = vi.hoisted(() => () => ({ default: { render: (h: (tag: string) => unknown) => h('div') } }))
vi.mock('@/components/panels/MinSettingsPanel.vue', stub)
vi.mock('@/components/panels/KlippyStatePanel.vue', stub)
vi.mock('@/components/panels/Status/Printstatus.vue', stub)
vi.mock('@/components/panels/Status/Gcodefiles.vue', stub)
vi.mock('@/components/panels/Status/History.vue', stub)
vi.mock('@/components/panels/Status/Jobqueue.vue', stub)
vi.mock('@/components/panels/Status/ExcludeObject.vue', stub)
vi.mock('@/components/panels/Status/PrintstatusThumbnail.vue', stub)
vi.mock('@/components/panels/Status/PauseAtLayerDialog.vue', stub)

Vue.use(Vuex)
i18n.setLocaleMessage('en', en)

const flush = () => new Promise((resolve) => setTimeout(resolve))
const text = en.Panels.StatusPanel

describe.each([
    { label: text.PausePrint, method: 'printer.print.pause', printState: 'printing' },
    { label: text.ResumePrint, method: 'printer.print.resume', printState: 'paused' },
    { label: text.CancelPrint, method: 'printer.print.cancel', printState: 'paused' },
    { label: text.ReprintJob, method: 'printer.print.start', printState: 'complete' },
])('StatusPanel loading state: $label', ({ label, method, printState }) => {
    let vm: Vue
    let store: Store<RootState>
    let settle: { resolve: (result: string) => void; reject: (error: Error) => void }

    const button = () => document.body.querySelector(`[aria-label="${label}"]`) as HTMLButtonElement
    const isLoading = () => button().classList.contains('v-btn--loading')

    const mount = async () => {
        const socket = new WebSocketClient({ url: '', store })
        const PanelWithSocket = (StatusPanel as unknown as VueConstructor).extend({
            beforeCreate() {
                Object.assign(this, { $socket: socket })
            },
        })

        vm = new Vue({
            store,
            vuetify,
            i18n,
            render: (h) => h('v-app', [h(PanelWithSocket)]),
        }).$mount(document.body.appendChild(document.createElement('div')))
        await flush()
    }

    const unmount = () => {
        vm.$destroy()
        document.body.innerHTML = ''
    }

    beforeEach(async () => {
        vi.spyOn(window.console, 'error').mockImplementation(() => undefined)
        request.mockReset()
        request.mockImplementation(() => new Promise((resolve, reject) => (settle = { resolve, reject })))

        store = new Store({
            modules: {
                socket: { namespaced: true, state: { loadings: [], isConnected: true }, actions, mutations },
                server: {
                    namespaced: true,
                    state: { klippy_connected: true, klippy_state: 'ready' },
                    modules: { jobQueue: { namespaced: true, getters: { jobsCount: () => 0 } } },
                },
                printer: {
                    namespaced: true,
                    state: { print_stats: { state: printState, filename: 'benchy.gcode' } },
                    getters: { printPercent: () => 0, macros: () => [] },
                },
                gui: {
                    namespaced: true,
                    state: { uiSettings: {}, general: {} },
                    getters: { getPanelExpand: () => () => true },
                },
            },
        } as unknown as ConstructorParameters<typeof Store<RootState>>[0])
        await mount()
    })

    afterEach(() => {
        unmount()
        vi.restoreAllMocks()
    })

    it.each(['resolve', 'reject'] as const)(
        'keeps the spinner after a page change until it settles (%s)',
        async (end) => {
            expect(isLoading()).toBe(false)

            button().click()
            await flush()
            expect(request.mock.calls.map((call) => call[0])).toEqual([method])
            expect(isLoading()).toBe(true)

            unmount()
            await mount()
            expect(isLoading()).toBe(true)

            if (end === 'resolve') settle.resolve('ok')
            else settle.reject(new Error('request failed'))
            await flush()
            expect(isLoading()).toBe(false)
        }
    )
})
