// @vitest-environment jsdom
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import axios, { type AxiosRequestConfig } from 'axios'
import en from '@/locales/en.json'
import Vue, { type CreateElement } from 'vue'
import Vuex, { Store } from 'vuex'
import vuetify from '@/plugins/vuetify'
import i18n from '@/plugins/i18n'
import TheTopbar from '@/components/TheTopbar.vue'

const stub = vi.hoisted(() => () => ({ default: { render: (h: (tag: string) => unknown) => h('div') } }))
vi.mock('@/components/TheTopCornerMenu.vue', stub)
vi.mock('@/components/TheSettingsMenu.vue', stub)
vi.mock('@/components/ui/PrinterSelector.vue', stub)
vi.mock('@/components/ui/MainsailLogo.vue', stub)
vi.mock('@/components/notifications/TheNotificationMenu.vue', stub)
vi.mock('@/components/dialogs/EmergencyStopDialog.vue', stub)

Vue.use(Vuex)
i18n.setLocaleMessage('en', en)

const flush = () => new Promise((resolve) => setTimeout(resolve))

describe('TheTopbar upload and print', () => {
    let vm: Vue
    let settle: { resolve: (response: unknown) => void; reject: (error: unknown) => void }
    const toast = { success: vi.fn(), error: vi.fn() }
    const push = vi.fn()
    const post = vi.fn()
    const http = { post, createCancelToken: () => axios.CancelToken.source(), isCancel: axios.isCancel }
    let showTopbar: { value: boolean }

    const input = () => vm.$el.querySelector('input[type=file]') as HTMLInputElement
    const isLoading = () => vm.$el.querySelector('.upload-and-start-button')?.classList.contains('v-btn--loading')
    const snackbar = () => vm.$el.querySelector('.v-snack__wrapper') as HTMLElement
    const isSnackbarVisible = () => snackbar() !== null && snackbar().style.display !== 'none'

    const selectFile = async () => {
        const files = [new File(['G28'], 'benchy.gcode')]
        Object.defineProperty(input(), 'files', { value: files, configurable: true })
        input().dispatchEvent(new Event('change'))
        await flush()
    }

    beforeEach(() => {
        vi.clearAllMocks()
        showTopbar = Vue.observable({ value: true })
        vi.spyOn(window.console, 'error').mockImplementation(() => undefined)
        post.mockImplementation(
            (_url: string, _data: FormData, config?: AxiosRequestConfig) =>
                new Promise((resolve, reject) => {
                    settle = { resolve, reject }
                    config?.cancelToken?.promise.then(reject)
                })
        )

        const store = new Store({
            state: { naviDrawer: false },
            actions: { setNaviDrawer: () => undefined },
            modules: {
                socket: {
                    namespaced: true,
                    state: { loadings: [], isConnected: true },
                    getters: { getUrl: () => 'http://printer' },
                },
                server: {
                    namespaced: true,
                    state: { klippy_connected: true, klippy_state: 'ready', registered_directories: ['gcodes'] },
                },
                printer: { namespaced: true, state: { print_stats: { state: 'standby' } } },
                farm: { namespaced: true, getters: { printerCount: () => 0 } },
                files: { namespaced: true, getters: { sidebarLogoUrl: () => null } },
                gui: {
                    namespaced: true,
                    state: { uiSettings: {}, general: { printername: 'printer' } },
                    getters: { theme: () => 'mainsail' },
                },
            },
        })

        const TopbarWithMocks = (TheTopbar as unknown as typeof Vue).extend({
            components: { RouterLink: { render: (h: CreateElement) => h('a') } },
            beforeCreate() {
                Object.assign(this, { $http: http, $toast: toast, $route: { fullPath: '/files' }, $router: { push } })
            },
        })

        vm = new Vue({
            store,
            vuetify,
            i18n,
            render: (h) => h('v-app', [showTopbar.value ? h(TopbarWithMocks) : h('div')]),
        }).$mount(document.body.appendChild(document.createElement('div')))
    })

    afterEach(() => {
        vm.$destroy()
        document.body.innerHTML = ''
        Vue.config.errorHandler = undefined as unknown as typeof Vue.config.errorHandler
        vi.restoreAllMocks()
    })

    it('shows the spinner while uploading and opens the dashboard afterwards', async () => {
        expect(isLoading()).toBe(false)

        await selectFile()
        expect(isLoading()).toBe(true)
        expect(isSnackbarVisible()).toBe(true)

        const formData = post.mock.calls[0][1] as FormData
        expect((formData.get('file') as File).name).toBe('benchy.gcode')
        expect(formData.get('print')).toBe('true')

        settle.resolve({ data: { item: { path: 'benchy.gcode', root: 'gcodes' }, print_started: true } })
        await flush()

        expect(isLoading()).toBe(false)
        expect(toast.success).toHaveBeenCalledExactlyOnceWith('Upload of benchy.gcode successful!')
        expect(toast.error).not.toHaveBeenCalled()
        expect(push).toHaveBeenCalledExactlyOnceWith('/')
    })

    it('removes the spinner and only shows an error after a failed upload', async () => {
        await selectFile()
        expect(isLoading()).toBe(true)

        settle.reject(new Error('Network Error'))
        await flush()

        expect(isLoading()).toBe(false)
        expect(toast.error).toHaveBeenCalledExactlyOnceWith(en.App.TopBar.CannotUploadTheFile)
        expect(toast.success).not.toHaveBeenCalled()
        expect(push).not.toHaveBeenCalled()
    })

    it('removes the spinner without a message after a cancelled upload', async () => {
        await selectFile()
        expect(isLoading()).toBe(true)

        const cancelButton = snackbar().querySelector('button') as HTMLButtonElement
        cancelButton.click()
        await flush()

        expect(isLoading()).toBe(false)
        expect(toast.success).not.toHaveBeenCalled()
        expect(toast.error).not.toHaveBeenCalled()
        expect(push).not.toHaveBeenCalled()
    })

    it('still shows the success message if the top bar was removed during the upload', async () => {
        const errorHandler = vi.fn()
        Vue.config.errorHandler = errorHandler

        await selectFile()
        showTopbar.value = false
        await flush()
        expect(vm.$el.querySelector('input[type=file]')).toBeNull()

        settle.resolve({ data: { item: { path: 'benchy.gcode', root: 'gcodes' }, print_started: true } })
        await flush()

        expect(errorHandler).not.toHaveBeenCalled()
        expect(toast.success).toHaveBeenCalledExactlyOnceWith('Upload of benchy.gcode successful!')
    })

    it('can upload again after a failure', async () => {
        await selectFile()
        settle.reject(new Error('Network Error'))
        await flush()

        await selectFile()
        expect(post).toHaveBeenCalledTimes(2)
        expect(isLoading()).toBe(true)
    })
})
