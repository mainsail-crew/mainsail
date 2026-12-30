// @vitest-environment jsdom
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import Vue from 'vue'
import Vuex, { Store } from 'vuex'
import en from '@/locales/en.json'
import vuetify from '@/plugins/vuetify'
import i18n from '@/plugins/i18n'
import SettingsUsersTab from '@/components/settings/SettingsUsersTab.vue'
import type { AccessUser } from '@/types/moonraker/AccessRPC'

Vue.use(Vuex)
i18n.setLocaleMessage('en', en)

const text = en.Settings.UsersTab
const users: AccessUser[] = [
    { username: 'local-user', source: 'moonraker', created_on: 1 },
    { username: 'ldap-user', source: 'ldap', created_on: 2 },
]

const tick = async () => {
    for (let i = 0; i < 6; i++) await Vue.nextTick()
}

describe('SettingsUsersTab (mounted)', () => {
    const originalSocket = Vue.prototype.$socket
    const request = vi.fn()
    let vm: Vue

    const dialog = () => document.body.querySelector('.confirm-top-corner-menu-dialog')
    const openDeleteDialog = async (label: string) => {
        vm.$el.querySelector<HTMLButtonElement>(`button[aria-label="${label}"]`)?.click()
        await tick()
    }

    beforeEach(async () => {
        request.mockReset()
        request.mockResolvedValue({})
        Vue.prototype.$socket = { request }

        vm = new Vue({
            store: new Store({
                modules: {
                    gui: {
                        namespaced: true,
                        state: { general: { dateFormat: null, timeFormat: null } },
                        getters: { getPanelExpand: () => () => true, getHours12Format: () => false },
                    },
                    server: {
                        namespaced: true,
                        state: { config: {} },
                        modules: {
                            authorization: {
                                namespaced: true,
                                state: { users, currentUsername: 'admin' },
                                actions: { loadUsers: () => {} },
                            },
                        },
                    },
                },
            }),
            vuetify,
            i18n,
            render: (h) => h('v-app', [h(SettingsUsersTab)]),
        }).$mount(document.body.appendChild(document.createElement('div')))
        await tick()
    })

    afterEach(() => {
        vm.$destroy()
        document.body.innerHTML = ''
        Vue.prototype.$socket = originalSocket
    })

    it.each([
        {
            username: 'local-user',
            title: text.DeleteUser,
            question: text.DeleteUserQuestion,
            button: en.Buttons.Delete,
        },
        {
            username: 'ldap-user',
            title: text.RemoveUser,
            question: text.RemoveUserQuestion,
            button: en.Buttons.Remove,
        },
    ])('asks the matching question before it deletes $username', async ({ username, title, question, button }) => {
        await openDeleteDialog(title)

        expect(dialog()?.textContent).toContain(title)
        expect(dialog()?.textContent).toContain(question.replace('{username}', username))
        expect(request).not.toHaveBeenCalled()

        const buttons = [...(dialog()?.querySelectorAll('button') ?? [])]
        buttons.find((element) => element.textContent?.trim() === button)?.click()
        await tick()

        expect(request).toHaveBeenCalledWith('access.delete_user', { username })
    })
})
