// @vitest-environment jsdom
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import en from '@/locales/en.json'
import Vue, { type VueConstructor } from 'vue'
import Vuex, { Store } from 'vuex'
import vuetify from '@/plugins/vuetify'
import i18n from '@/plugins/i18n'
import GeneralBackup from '@/components/settings/General/GeneralBackup.vue'
import GeneralReset from '@/components/settings/General/GeneralReset.vue'
import GeneralRestore from '@/components/settings/General/GeneralRestore.vue'

Vue.use(Vuex)
i18n.setLocaleMessage('en', en)

const flush = () => new Promise((resolve) => setTimeout(resolve))

describe.each([
    ['GeneralBackup', GeneralBackup, 'backupMoonrakerDB', '.mainsail-backup-dialog', false],
    ['GeneralRestore', GeneralRestore, 'restoreMoonrakerDB', '.mainsail-restore-dialog', true],
    ['GeneralReset', GeneralReset, 'resetMoonrakerDB', '.mainsail-reset-dialog', true],
])('%s loading state', (_, component, action, dialog, reloadsPage) => {
    let vm: Vue
    let settle: { resolve: () => void; reject: (error: Error) => void }
    const run = vi.fn(() => new Promise<void>((resolve, reject) => (settle = { resolve, reject })))
    const errorHandler = vi.fn()

    const button = () => document.body.querySelector(`${dialog} button.red`) as HTMLButtonElement
    const isLoading = () => button().classList.contains('v-btn--loading')

    beforeEach(async () => {
        run.mockClear()
        errorHandler.mockClear()
        Vue.config.errorHandler = errorHandler

        const ComponentWithSocket = (component as unknown as VueConstructor).extend({
            beforeCreate() {
                Object.assign(this, { $socket: { request: async () => ({ namespaces: [] }) } })
            },
        })

        const store = new Store({
            modules: {
                socket: { namespaced: true, state: { loadings: [] }, getters: { getUrl: () => '' } },
                server: { namespaced: true, state: { components: [] } },
                gui: {
                    namespaced: true,
                    state: {},
                    getters: { getPanelExpand: () => () => true },
                    actions: { [action]: run },
                },
            },
        })

        vm = new Vue({
            store,
            vuetify,
            i18n,
            render: (h) => h('v-app', [h(ComponentWithSocket, { ref: 'component' })]),
        }).$mount(document.body.appendChild(document.createElement('div')))
        ;(vm.$refs.component as Vue & { showDialog: boolean }).showDialog = true
        await flush()
    })

    afterEach(() => {
        vm.$destroy()
        document.body.innerHTML = ''
        Vue.config.errorHandler = undefined as unknown as typeof Vue.config.errorHandler
    })

    it('shows the spinner while the action runs', async () => {
        expect(isLoading()).toBe(false)

        button().click()
        await flush()

        expect(run).toHaveBeenCalledOnce()
        expect(isLoading()).toBe(true)

        settle.resolve()
        await flush()

        // restore and reset keep the spinner until the page is reloaded
        expect(isLoading()).toBe(reloadsPage)
    })

    it('removes the spinner and keeps the dialog open after a failure', async () => {
        const error = new Error('request failed')

        button().click()
        await flush()
        expect(isLoading()).toBe(true)

        settle.reject(error)
        await flush()

        expect(isLoading()).toBe(false)
        expect((vm.$refs.component as Vue & { showDialog: boolean }).showDialog).toBe(true)
        expect(errorHandler.mock.calls[0][0]).toBe(error)
    })
})
