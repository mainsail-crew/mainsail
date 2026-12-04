import { describe, expect, it } from 'vitest'
import { getters } from '@/store/server/timelapse/getters'
import { getDefaultState } from '@/store/server/timelapse'
import type { TimelapseRenderStatus } from '@/types/moonraker/TimelapseRPC'
import type { RootState } from '@/store/types'

const isRendering = (status: TimelapseRenderStatus | null): boolean => {
    const state = getDefaultState()
    state.rendering = { status, progress: 0, filename: '' }

    return getters.isRendering(state, {}, {} as RootState, {})
}

describe('server/timelapse/getters', () => {
    it('is rendering while the render is running', () => {
        expect(isRendering('running')).toBe(true)
    })

    it('is not rendering otherwise', () => {
        expect(isRendering(null)).toBe(false)
        expect(isRendering('success')).toBe(false)
        expect(isRendering('skipped')).toBe(false)
    })
})
