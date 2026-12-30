// @vitest-environment jsdom
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import Vue from 'vue'
import Vuex, { Store } from 'vuex'
import en from '@/locales/en.json'
import vuetify from '@/plugins/vuetify'
import i18n from '@/plugins/i18n'
import ApiKeyDialog from '@/components/settings/Users/ApiKeyDialog.vue'

Vue.use(Vuex)
i18n.setLocaleMessage('en', en)

const text = en.Settings.UsersTab

const tick = async () => {
    for (let i = 0; i < 6; i++) await Vue.nextTick()
}

describe('ApiKeyDialog (mounted)', () => {
    const originalSocket = Vue.prototype.$socket
    const request = vi.fn()
    let vm: Vue

    const mount = async () => {
        vm = new Vue({
            store: new Store({
                modules: {
                    gui: { namespaced: true, state: {}, getters: { getPanelExpand: () => () => true } },
                },
            }),
            vuetify,
            i18n,
            render: (h) => h('v-app', [h(ApiKeyDialog, { props: { value: true } })]),
        }).$mount(document.body.appendChild(document.createElement('div')))
        await tick()
    }

    const keyField = () => document.body.querySelector('.api-key-dialog input') as HTMLInputElement | null
    const qrCodePath = () => document.body.querySelector('.qr-code path')?.getAttribute('d')
    const clickButton = async (container: string, label: string) => {
        const buttons = [...document.body.querySelectorAll<HTMLButtonElement>(`${container} button`)]
        buttons.find((button) => button.textContent?.trim() === label)?.click()
        await tick()
    }

    beforeEach(() => {
        request.mockReset()
        request.mockImplementation(async (method: string) => (method === 'access.post_api_key' ? 'new-key' : 'old-key'))
        Vue.prototype.$socket = { request }
    })

    afterEach(() => {
        vm.$destroy()
        document.body.innerHTML = ''
        Vue.prototype.$socket = originalSocket
        vi.restoreAllMocks()
    })

    it('shows the key as text and as QR code', async () => {
        await mount()

        expect(keyField()?.value).toBe('old-key')
        expect(qrCodePath()).toBeTruthy()
    })

    it('creates a new key only after a confirmation', async () => {
        await mount()
        const oldPath = qrCodePath()

        await clickButton('.api-key-dialog', text.CreateApiKey)
        expect(request).not.toHaveBeenCalledWith('access.post_api_key')

        await clickButton('.confirm-top-corner-menu-dialog', text.CreateApiKey)
        expect(request).toHaveBeenCalledWith('access.post_api_key')
        expect(keyField()?.value).toBe('new-key')
        expect(qrCodePath()).not.toBe(oldPath)
    })

    it('shows the error of Moonraker', async () => {
        vi.spyOn(window.console, 'error').mockImplementation(() => {})
        request.mockRejectedValue({ code: 401, message: 'Unauthorized' })
        await mount()

        expect(document.body.querySelector('.api-key-dialog')?.textContent).toContain('Unauthorized')
        expect(keyField()).toBeNull()
    })
})
