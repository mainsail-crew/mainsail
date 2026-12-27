// @vitest-environment jsdom
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import Vue from 'vue'
import Vuex, { Store } from 'vuex'
import en from '@/locales/en.json'
import vuetify from '@/plugins/vuetify'
import i18n from '@/plugins/i18n'
import TheUserMenu from '@/components/TheUserMenu.vue'

Vue.use(Vuex)
i18n.setLocaleMessage('en', en)

const changePassword = en.Settings.UsersTab.ChangePassword
const { Logout: logoutLabel, LdapPasswordDescription: ldapDescription, ManageUsers: manageUsers } = en.App.UserMenu

const tick = async () => {
    for (let i = 0; i < 6; i++) await Vue.nextTick()
}

// Vuetify opens menus in an animation frame
const waitForMenu = () => vi.waitFor(() => expect(document.body.querySelector('.the-user-menu')).not.toBeNull())

describe('TheUserMenu (mounted)', () => {
    const originalSocket = Vue.prototype.$socket
    const request = vi.fn()
    const close = vi.fn()
    const logout = vi.fn()
    const onManageUsers = vi.fn()
    let vm: Vue

    const openMenu = async (authSource = 'moonraker') => {
        vm = new Vue({
            store: new Store({
                modules: {
                    socket: { namespaced: true, state: { username: 'anna', authSource }, actions: { logout } },
                },
            }),
            vuetify,
            i18n,
            render: (h) => h('v-app', [h(TheUserMenu, { on: { 'manage-users': onManageUsers } })]),
        }).$mount(document.body.appendChild(document.createElement('div')))
        await tick()

        vm.$el.querySelector<HTMLButtonElement>('button[aria-label=anna]')?.click()
        await waitForMenu()
    }

    const menuText = () => document.body.querySelector('.the-user-menu')?.textContent
    const passwordDialog = () => document.body.querySelector('.user-password-dialog')
    const passwordInputs = () => [
        ...document.body.querySelectorAll<HTMLInputElement>('.user-password-dialog input[type=password]'),
    ]
    const clickDialogButton = async (label: string) => {
        const buttons = [...document.body.querySelectorAll<HTMLButtonElement>('.user-password-dialog button')]
        buttons.find((button) => button.textContent?.trim() === label)?.click()
        await tick()
    }
    const clickEntry = async (label: string) => {
        const entries = [...document.body.querySelectorAll<HTMLElement>('.the-user-menu .v-list-item--link')]
        entries.find((entry) => entry.textContent?.trim() === label)?.click()
        await tick()
    }

    beforeEach(() => {
        request.mockReset().mockResolvedValue({ username: 'anna', action: 'user_password_reset' })
        close.mockReset()
        logout.mockReset()
        onManageUsers.mockReset()
        Vue.prototype.$socket = { request, close }
    })

    afterEach(() => {
        vm.$destroy()
        document.body.innerHTML = ''
        Vue.prototype.$socket = originalSocket
        vi.unstubAllGlobals()
        vi.restoreAllMocks()
    })

    it.each([
        ['moonraker', en.App.UserMenu.MoonrakerUser],
        ['ldap', en.App.UserMenu.LdapUser],
    ])('shows the user type and the same entries for a %s user', async (authSource, userType) => {
        await openMenu(authSource)

        for (const text of ['anna', userType, changePassword, manageUsers, logoutLabel])
            expect(menuText()).toContain(text)
    })

    it('asks the parent to open the user settings', async () => {
        await openMenu()
        await clickEntry(manageUsers)

        expect(onManageUsers).toHaveBeenCalledOnce()
    })

    it('explains why LDAP users cannot change their password', async () => {
        await openMenu('ldap')
        await clickEntry(changePassword)

        expect(passwordDialog()?.textContent).toContain(ldapDescription)
        expect(passwordInputs()).toHaveLength(0)

        await clickDialogButton(en.Buttons.Close)
        expect(passwordDialog()).toBeNull()
    })

    it('changes the password and closes the dialog', async () => {
        await openMenu()
        await clickEntry(changePassword)

        for (const [index, value] of ['old-secret', 'new-secret', 'new-secret'].entries()) {
            passwordInputs()[index].value = value
            passwordInputs()[index].dispatchEvent(new Event('input'))
            await tick()
        }
        passwordDialog()?.querySelector('form')?.dispatchEvent(new Event('submit'))
        await tick()

        expect(request).toHaveBeenCalledWith('access.user.password', {
            password: 'old-secret',
            new_password: 'new-secret',
        })
        expect(passwordDialog()).toBeNull()
    })

    it('does not keep an entered password after the dialog was closed', async () => {
        await openMenu()
        await clickEntry(changePassword)
        passwordInputs()[0].value = 'old-secret'
        passwordInputs()[0].dispatchEvent(new Event('input'))
        await tick()

        await clickDialogButton(en.Buttons.Cancel)
        expect(passwordDialog()).toBeNull()

        await clickEntry(changePassword)
        expect(passwordInputs().map((input) => input.value)).toEqual(['', '', ''])
    })

    it('logs out, closes the connection and reloads the page', async () => {
        const reload = vi.fn()
        vi.stubGlobal('location', { reload })
        await openMenu()
        await clickEntry(logoutLabel)

        expect(logout).toHaveBeenCalledOnce()
        expect(close).toHaveBeenCalledOnce()
        expect(reload).toHaveBeenCalledOnce()
    })
})
