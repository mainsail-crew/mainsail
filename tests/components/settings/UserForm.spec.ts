// @vitest-environment jsdom
import { afterEach, describe, expect, it, vi } from 'vitest'
import Vue from 'vue'
import Vuex, { Store } from 'vuex'
import en from '@/locales/en.json'
import vuetify from '@/plugins/vuetify'
import i18n from '@/plugins/i18n'
import UserForm from '@/components/settings/Users/UserForm.vue'
import type { AccessUser } from '@/types/moonraker/AccessRPC'

Vue.use(Vuex)
i18n.setLocaleMessage('en', en)

const tick = async () => {
    for (let i = 0; i < 4; i++) await Vue.nextTick()
}

describe('UserForm (mounted)', () => {
    let vm: Vue

    const mount = (user: AccessUser | null = null) => {
        vm = new Vue({
            store: new Store({}),
            vuetify,
            i18n,
            render: (h) => h('v-app', [h(UserForm, { props: { user } })]),
        }).$mount(document.body.appendChild(document.createElement('div')))
    }

    const fill = async (...values: string[]) => {
        const inputs = [...vm.$el.querySelectorAll('input')].filter((input) => !input.disabled)
        expect(inputs).toHaveLength(values.length)

        for (const [index, value] of values.entries()) {
            inputs[index].dispatchEvent(new Event('focus'))
            inputs[index].value = value
            inputs[index].dispatchEvent(new Event('input'))
            await tick()
            inputs[index].dispatchEvent(new Event('blur'))
        }
        await tick()
    }

    const isValid = () => !(vm.$el.querySelector('button[type=submit]') as HTMLButtonElement).disabled

    afterEach(() => {
        vm.$destroy()
        document.body.innerHTML = ''
        vi.restoreAllMocks()
    })

    it.each([
        ['the shortest password', 'anna', '1234', true],
        ['a password that is too short', 'anna', '123', false],
        ['a password that equals the username', 'anna', 'anna', false],
        ['the longest username', 'a'.repeat(60), 'secret', true],
        ['a username that is too long', 'a'.repeat(61), 'secret', false],
    ])('checks %s', async (_, username, password, valid) => {
        mount()
        await fill(username, password, password)

        expect(isValid()).toBe(valid)
    })

    it('checks the password again if the username changes', async () => {
        mount()
        await fill('stefan', 'anna', 'anna')
        expect(isValid()).toBe(true)

        await fill('anna', 'anna', 'anna')
        expect(isValid()).toBe(false)
        expect(vm.$el.textContent).toContain(en.Settings.UsersTab.PasswordEqualsUsername)
    })

    it('accepts an existing short password and a long username when the password is changed', async () => {
        mount({ username: 'a'.repeat(61), source: 'moonraker', created_on: 1 })

        await fill('1', 'secret', 'secret')
        expect(isValid()).toBe(true)

        await fill('1', '123', '123')
        expect(isValid()).toBe(false)
    })
})
