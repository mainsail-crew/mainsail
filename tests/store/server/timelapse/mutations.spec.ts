import { describe, expect, it } from 'vitest'
import { mutations } from '@/store/server/timelapse/mutations'
import { getDefaultState } from '@/store/server/timelapse'
import { timelapseSettings } from './fixtures'

describe('server/timelapse/mutations', () => {
    it('replaces the settings', () => {
        const state = getDefaultState()
        const settings = timelapseSettings({ enabled: false, blockedsettings: ['snapshoturl'] })

        mutations.setSettings(state, settings)

        expect(state.settings).toEqual(settings)
    })

    it('replaces the last frame instead of mutating it', () => {
        const state = getDefaultState()
        const before = state.lastFrame

        mutations.setLastFrame(state, { count: 5, file: 'frame000005.jpg' })

        expect(state.lastFrame).toEqual({ count: 5, file: 'frame000005.jpg' })
        expect(before).toEqual({ count: 0, file: '' })
    })

    it('sets and resets the rendering state', () => {
        const state = getDefaultState()

        mutations.setRendering(state, { status: 'running', progress: 30, filename: '' })
        expect(state.rendering).toEqual({ status: 'running', progress: 30, filename: '' })

        mutations.resetRendering(state, undefined)
        expect(state.rendering).toEqual(getDefaultState().rendering)
    })

    it('resets to the default state', () => {
        const state = getDefaultState()
        mutations.setSettings(state, timelapseSettings({ enabled: false }))
        mutations.setLastFrame(state, { count: 5, file: 'frame000005.jpg' })

        mutations.reset(state, undefined)

        expect(state).toEqual(getDefaultState())
    })
})
