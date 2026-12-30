// @vitest-environment jsdom
import { afterEach, describe, expect, it, vi } from 'vitest'
import Vue from 'vue'
import Vuex, { Store } from 'vuex'
import en from '@/locales/en.json'
import vuetify from '@/plugins/vuetify'
import i18n from '@/plugins/i18n'
import TheLoginDialog from '@/components/dialogs/TheLoginDialog.vue'

vi.mock('@/components/dialogs/LoginDialogHeader.vue', () => ({ default: { render: () => null } }))

Vue.use(Vuex)
i18n.setLocaleMessage('en', en)

const tick = async () => {
    for (let i = 0; i < 4; i++) await Vue.nextTick()
}

describe('TheLoginDialog (mounted)', () => {
    let vm: Vue
    const login = vi.fn()

    const mount = async (availableAuthSources: string[], defaultAuthSource = 'moonraker', state = {}) => {
        vm = new Vue({
            store: new Store({
                modules: {
                    socket: {
                        namespaced: true,
                        state: { availableAuthSources, defaultAuthSource, ...state },
                        actions: { login: (_, payload) => login(payload) },
                    },
                },
            }),
            vuetify,
            i18n,
            render: (h) => h('v-app', [h(TheLoginDialog)]),
        }).$mount(document.body.appendChild(document.createElement('div')))
        await tick()
    }

    const selectedSource = () => document.querySelector('.v-select__selection')?.textContent

    afterEach(() => {
        vm.$destroy()
        document.body.innerHTML = ''
        vi.clearAllMocks()
    })

    it('hides the source if there is only one', async () => {
        await mount(['moonraker'])

        expect(document.querySelector('.v-select')).toBeNull()
    })

    it.each([
        ['moonraker', 'Moonraker'],
        ['ldap', 'LDAP'],
        ['oauth', 'oauth'],
    ])('shows the source %s as %s', async (source, name) => {
        await mount(['moonraker', 'ldap', 'oauth'], source)

        expect(selectedSource()).toBe(name)
    })

    it('sends the raw source to Moonraker', async () => {
        // the component reconnects after a successful login, so let the login fail
        login.mockRejectedValue(new Error('rejected'))
        vi.spyOn(window.console, 'error').mockImplementation(() => undefined)
        await mount(['moonraker', 'ldap'], 'ldap')

        document.querySelector('form')?.dispatchEvent(new Event('submit'))
        await tick()

        expect(login).toHaveBeenCalledWith(expect.objectContaining({ source: 'ldap' }))
    })

    it.each([
        { loginRequired: false, isTrustedClient: false, visible: true },
        { loginRequired: true, isTrustedClient: false, visible: false },
        { loginRequired: true, isTrustedClient: true, visible: false },
    ])('shows the untrusted hint: $visible (login required: $loginRequired)', async ({ visible, ...state }) => {
        await mount(['moonraker'], 'moonraker', state)

        expect(document.body.textContent?.includes('trusted_clients')).toBe(visible)
    })

    it('links to the documentation', async () => {
        await mount(['moonraker'])

        const links = [...document.querySelectorAll('a')].map((link) => link.href)
        expect(links).toEqual([
            'https://docs.mainsail.xyz/features/authorization/#forgot-password',
            'https://docs.mainsail.xyz/faq/login-dialog/',
        ])
    })
})
