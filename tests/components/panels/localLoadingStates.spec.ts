// @vitest-environment jsdom
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import en from '@/locales/en.json'
import Vue, { type VueConstructor } from 'vue'
import Vuex, { Store } from 'vuex'
import vuetify from '@/plugins/vuetify'
import i18n from '@/plugins/i18n'
import EndstopPanel from '@/components/panels/Machine/EndstopPanel.vue'
import JobqueuePanel from '@/components/panels/JobqueuePanel.vue'
import KlippyStatePanel from '@/components/panels/KlippyStatePanel.vue'
import StatusPanel from '@/components/panels/StatusPanel.vue'

const stub = vi.hoisted(() => () => ({ default: { render: (h: (tag: string) => unknown) => h('div') } }))
vi.mock('@/components/panels/MinSettingsPanel.vue', stub)
vi.mock('@/components/panels/Status/Printstatus.vue', stub)
vi.mock('@/components/panels/Status/Gcodefiles.vue', stub)
vi.mock('@/components/panels/Status/History.vue', stub)
vi.mock('@/components/panels/Status/Jobqueue.vue', stub)
vi.mock('@/components/panels/Status/ExcludeObject.vue', stub)
vi.mock('@/components/panels/Status/PrintstatusThumbnail.vue', stub)
vi.mock('@/components/panels/Status/PauseAtLayerDialog.vue', stub)
vi.mock('@/components/panels/Status/JobqueueEntry.vue', stub)
vi.mock('@/components/panels/Status/JobqueueEntrySum.vue', stub)
vi.mock('vuedraggable', stub)

Vue.use(Vuex)
i18n.setLocaleMessage('en', en)

const flush = () => new Promise((resolve) => setTimeout(resolve))

interface Case {
    name: string
    component: unknown
    button: () => HTMLButtonElement
    printState?: string
    klippyState?: string
}

const byLabel = (label: string) => () => document.body.querySelector(`[aria-label="${label}"]`) as HTMLButtonElement
const byText = (text: string) => () =>
    [...document.body.querySelectorAll('button')].find((button) => button.textContent?.trim() === text)!
const bySelector = (selector: string) => () => document.body.querySelector(selector) as HTMLButtonElement

const status = en.Panels.StatusPanel
const klippy = en.Panels.KlippyStatePanel

const cases: Case[] = [
    { name: 'clear print', component: StatusPanel, button: byLabel(status.ClearPrintStats), printState: 'complete' },
    { name: 'restart', component: KlippyStatePanel, button: byText(klippy.Restart), klippyState: 'error' },
    {
        name: 'firmware restart',
        component: KlippyStatePanel,
        button: byText(klippy.FirmwareRestart),
        klippyState: 'error',
    },
    { name: 'pause job queue', component: JobqueuePanel, button: bySelector('.jobqueue-panel button.warning--text') },
    { name: 'query endstops', component: EndstopPanel, button: bySelector('.v-card__actions button') },
]

describe.each(cases)('local loading state: $name', ({ component, button, printState, klippyState }) => {
    let vm: Vue
    let settle: { resolve: () => void; reject: (error: Error) => void }
    const run = vi.fn(() => new Promise<void>((resolve, reject) => (settle = { resolve, reject })))

    const isLoading = () => button().classList.contains('v-btn--loading')

    beforeEach(async () => {
        run.mockClear()
        // clearing the print passes errors on to Vue
        Vue.config.errorHandler = () => undefined
        vi.spyOn(window.console, 'error').mockImplementation(() => undefined)

        const store = new Store({
            modules: {
                socket: { namespaced: true, state: { loadings: [], isConnected: true } },
                server: {
                    namespaced: true,
                    state: {
                        klippy_connected: true,
                        klippy_state: klippyState ?? 'ready',
                        klippy_message: 'message',
                    },
                    modules: {
                        jobQueue: {
                            namespaced: true,
                            state: { queue_state: 'ready' },
                            getters: { jobs: () => [], jobsCount: () => 0 },
                            actions: { pause: run },
                        },
                        power: { namespaced: true, getters: { getDevice: () => () => null } },
                    },
                },
                printer: {
                    namespaced: true,
                    state: { print_stats: { state: printState ?? 'standby', filename: 'benchy.gcode' } },
                    getters: { printPercent: () => 0, macros: () => [] },
                    actions: { queryEndstops: run, sendGcode: run },
                },
                gui: {
                    namespaced: true,
                    state: { uiSettings: {}, general: {} },
                    getters: { getPanelExpand: () => () => true },
                },
            },
        })

        const ComponentWithSocket = (component as VueConstructor).extend({
            beforeCreate() {
                Object.assign(this, { $socket: { request: run } })
            },
        })

        vm = new Vue({
            store,
            vuetify,
            i18n,
            render: (h) => h('v-app', [h(ComponentWithSocket)]),
        }).$mount(document.body.appendChild(document.createElement('div')))
        await flush()
    })

    afterEach(() => {
        vm.$destroy()
        document.body.innerHTML = ''
        Vue.config.errorHandler = undefined as unknown as typeof Vue.config.errorHandler
        vi.restoreAllMocks()
    })

    it.each(['resolve', 'reject'] as const)('shows the spinner until the request settles (%s)', async (result) => {
        expect(isLoading()).toBe(false)

        button().click()
        await flush()
        expect(run).toHaveBeenCalledOnce()
        expect(isLoading()).toBe(true)

        settle[result](new Error('request failed'))
        await flush()
        expect(isLoading()).toBe(false)
    })
})
