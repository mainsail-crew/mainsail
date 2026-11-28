import { beforeEach, describe, expect, it, vi } from 'vitest'
import Vue from 'vue'
import Vuex, { Store } from 'vuex'
import { getDefaultState, timelapse } from '@/store/server/timelapse'
import type { ServerTimelapseState } from '@/store/server/timelapse/types'
import type { TimelapseNotification, TimelapseSettings } from '@/types/moonraker/TimelapseRPC'
import { WebSocketClosedError } from '@/plugins/jsonRpcSocket'
import { timelapseSettings } from './fixtures'

Vue.use(Vuex)

type Responder = (params: Record<string, unknown>) => unknown

/** Minimal fake of the settings of the moonraker-timelapse component */
let settings: TimelapseSettings

let responders: Record<string, Responder>
const emitAndWait = vi.fn<(method: string, params?: Record<string, unknown>, options?: unknown) => Promise<unknown>>(
    async (method, params = {}) => {
        const responder = responders[method]
        if (!responder) throw { code: -32601, message: `Method not found: ${method}` }

        return responder(params)
    }
)
const windowStub = { console: { error: vi.fn(), debug: vi.fn() } }
const toastError = vi.fn()
const addFailedInitComponent = vi.fn()

const createStore = () =>
    new Store({
        actions: {
            'server/addFailedInitComponent': (_, component: string) => addFailedInitComponent(component),
        },
        modules: {
            timelapse: { ...timelapse, state: getDefaultState() },
        },
    })

const timelapseState = (store: Store<unknown>) => (store.state as { timelapse: ServerTimelapseState }).timelapse

const notify = (store: Store<unknown>, payload: TimelapseNotification) =>
    store.dispatch('timelapse/notifyTimelapseEvent', payload)

describe('server/timelapse/actions', () => {
    beforeEach(() => {
        emitAndWait.mockClear()
        addFailedInitComponent.mockClear()
        toastError.mockClear()
        windowStub.console.error.mockClear()
        Vue.$socket = { emitAndWait } as unknown as typeof Vue.$socket
        Vue.$toast = { error: toastError } as unknown as typeof Vue.$toast
        vi.stubGlobal('window', windowStub)

        settings = timelapseSettings()

        responders = {
            'machine.timelapse.get_settings': () => ({ ...settings }),
            'machine.timelapse.post_settings': (params) => {
                settings = { ...settings, ...params }
                return { ...settings }
            },
            'machine.timelapse.lastframeinfo': () => ({ framecount: 12, lastframefile: 'frame000012.jpg' }),
            'machine.timelapse.render': () => ({
                action: 'render',
                status: 'skipped',
                msg: 'no frames to render, skip',
            }),
            'machine.timelapse.saveframes': () => ({
                action: 'saveframes',
                status: 'finished',
                zipfile: 'timelapse_test_frames.zip',
            }),
        }
    })

    describe('init', () => {
        it('loads the settings and the last frame', async () => {
            const store = createStore()

            await store.dispatch('timelapse/init')

            const state = timelapseState(store)
            expect(state.settings).toEqual(settings)
            expect(state.lastFrame).toEqual({ count: 12, file: 'frame000012.jpg' })
        })

        it('reports a failed init component when Moonraker answers init with an error', async () => {
            responders = {}
            const store = createStore()

            await expect(store.dispatch('timelapse/init')).resolves.toBeUndefined()
            expect(timelapseState(store)).toEqual(getDefaultState())
            expect(windowStub.console.error).toHaveBeenCalled()
            expect(addFailedInitComponent).toHaveBeenCalledWith('timelapse')
        })

        it('propagates non RPC errors to the caller', async () => {
            responders['machine.timelapse.lastframeinfo'] = () => {
                throw new WebSocketClosedError()
            }
            const store = createStore()

            await expect(store.dispatch('timelapse/init')).rejects.toBeInstanceOf(WebSocketClosedError)
            expect(addFailedInitComponent).not.toHaveBeenCalled()
        })
    })

    describe('notifyTimelapseEvent', () => {
        it('updates the last frame on a new frame', async () => {
            const store = createStore()

            await notify(store, { action: 'newframe', status: 'success', frame: '3', framefile: 'frame000003.jpg' })

            expect(timelapseState(store).lastFrame).toEqual({ count: 3, file: 'frame000003.jpg' })
        })

        it('ignores failed frames', async () => {
            const store = createStore()
            await store.dispatch('timelapse/init')

            await notify(store, { action: 'newframe', status: 'error' })

            expect(timelapseState(store).lastFrame).toEqual({ count: 12, file: 'frame000012.jpg' })
        })

        it('sets the render progress', async () => {
            const store = createStore()

            await notify(store, { action: 'render', status: 'running', progress: 42 })

            expect(timelapseState(store).rendering).toEqual({ status: 'running', progress: 42, filename: '' })
        })

        it('keeps the progress when a render is requested while rendering', async () => {
            const store = createStore()
            await notify(store, { action: 'render', status: 'running', progress: 42 })

            await notify(store, { action: 'render', status: 'running', msg: 'render is already running' })

            expect(timelapseState(store).rendering.progress).toBe(42)
        })

        it('sets the file name on success', async () => {
            const store = createStore()
            await notify(store, { action: 'render', status: 'running', progress: 99 })

            await notify(store, {
                action: 'render',
                status: 'success',
                msg: 'Rendering Video successful: timelapse_test.mp4',
                framecount: '10',
                filename: 'timelapse_test.mp4',
                printfile: 'test.gcode',
            })

            expect(timelapseState(store).rendering).toEqual({
                status: 'success',
                progress: 0,
                filename: 'timelapse_test.mp4',
            })
        })

        it('shows render errors and resets the rendering state', async () => {
            const store = createStore()
            await notify(store, { action: 'render', status: 'running', progress: 50 })

            await notify(store, { action: 'render', status: 'error', msg: 'ffmpeg not found' })

            expect(toastError).toHaveBeenCalledWith('ffmpeg not found')
            expect(timelapseState(store).rendering).toEqual(getDefaultState().rendering)
        })
    })

    describe('saveSettings', () => {
        it('sends the settings and stores the response', async () => {
            const store = createStore()

            await store.dispatch('timelapse/saveSettings', { enabled: false, output_framerate: 25 })

            expect(emitAndWait).toHaveBeenCalledWith('machine.timelapse.post_settings', {
                enabled: false,
                output_framerate: 25,
            })
            expect(timelapseState(store).settings).toEqual(settings)
            expect(timelapseState(store).settings.enabled).toBe(false)
        })

        it('propagates errors to the caller', async () => {
            responders['machine.timelapse.post_settings'] = () => {
                throw { code: 400, message: 'Invalid value' }
            }
            const store = createStore()

            await expect(store.dispatch('timelapse/saveSettings', { enabled: false })).rejects.toMatchObject({
                code: 400,
            })
        })
    })

    describe('renameCamera', () => {
        it('updates the camera when the timelapse camera was renamed', async () => {
            const store = createStore()
            await store.dispatch('timelapse/init')

            await store.dispatch('timelapse/renameCamera', { oldName: 'cam1', newName: 'cam2' })

            expect(emitAndWait).toHaveBeenCalledWith('machine.timelapse.post_settings', { camera: 'cam2' })
            expect(timelapseState(store).settings.camera).toBe('cam2')
        })

        it('ignores other webcams', async () => {
            const store = createStore()
            await store.dispatch('timelapse/init')
            emitAndWait.mockClear()

            await store.dispatch('timelapse/renameCamera', { oldName: 'other', newName: 'cam2' })

            expect(emitAndWait).not.toHaveBeenCalled()
        })
    })

    it('starts rendering and returns the result', async () => {
        const store = createStore()

        await expect(store.dispatch('timelapse/render')).resolves.toMatchObject({ status: 'skipped' })
        expect(emitAndWait).toHaveBeenCalledWith('machine.timelapse.render')
    })

    it('saves the frames and returns the result', async () => {
        const store = createStore()

        await expect(store.dispatch('timelapse/saveFrames')).resolves.toMatchObject({
            zipfile: 'timelapse_test_frames.zip',
        })
        expect(emitAndWait).toHaveBeenCalledWith('machine.timelapse.saveframes')
    })
})
