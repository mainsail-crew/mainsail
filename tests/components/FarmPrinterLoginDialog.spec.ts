// @vitest-environment jsdom
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import Vue from 'vue'
import Vuex, { Store } from 'vuex'
import en from '@/locales/en.json'
import vuetify from '@/plugins/vuetify'
import i18n from '@/plugins/i18n'
import FarmPrinterLoginDialog from '@/components/dialogs/FarmPrinterLoginDialog.vue'

vi.mock('@/components/dialogs/LoginDialogHeader.vue', () => ({ default: { render: () => null } }))

Vue.use(Vuex)
i18n.setLocaleMessage('en', en)

const tick = async () => {
    for (let i = 0; i < 6; i++) await Vue.nextTick()
}

describe('FarmPrinterLoginDialog (mounted)', () => {
    let vm: Vue & { open: boolean }
    const login = vi.fn()

    beforeEach(async () => {
        const printer = {
            namespaced: true,
            state: {
                authInfo: {
                    available_sources: ['moonraker', 'ldap'],
                    default_source: 'ldap',
                    login_required: true,
                    trusted: false,
                },
            },
            actions: { login: (_: unknown, payload: unknown) => login(payload) },
        }
        vm = new Vue({
            store: new Store({
                modules: {
                    farm: { namespaced: true, getters: { printerName: () => () => 'Voron' }, modules: { p1: printer } },
                },
            }),
            vuetify,
            i18n,
            data: { open: true },
            render(h) {
                const props = { value: this.open, printerId: 'p1' }
                const on = { input: (value: boolean) => (this.open = value) }
                return h('v-app', [h(FarmPrinterLoginDialog, { props, on })])
            },
        }).$mount(document.body.appendChild(document.createElement('div'))) as typeof vm
        await tick()
    })

    afterEach(() => {
        vm.$destroy()
        document.body.innerHTML = ''
        vi.restoreAllMocks()
        login.mockReset()
    })

    const submit = async () => {
        document.querySelector('form')?.dispatchEvent(new Event('submit'))
        await tick()
    }

    it('logs in to the farm printer with its own source and closes', async () => {
        login.mockResolvedValue(undefined)

        await submit()

        expect(login).toHaveBeenCalledWith(expect.objectContaining({ source: 'ldap' }))
        expect(vm.open).toBe(false)
    })

    it('hides the help links', () => {
        expect(document.querySelectorAll('a')).toHaveLength(0)
    })

    it('stays open and shows an error if the login fails', async () => {
        login.mockRejectedValue(new Error('rejected'))
        vi.spyOn(window.console, 'error').mockImplementation(() => undefined)

        await submit()

        expect(vm.open).toBe(true)
        expect(document.body.textContent).toContain(en.LoginDialog.LoginFailed)
    })
})
