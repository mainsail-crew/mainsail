import { describe, expect, it } from 'vitest'
import { convertLastFrameInfo, convertNewFrameEvent, convertRenderEvent } from '@/store/server/timelapse/helpers'

describe('server/timelapse/helpers', () => {
    it('converts the last frame info', () => {
        expect(convertLastFrameInfo({ framecount: 12, lastframefile: 'frame000012.jpg' })).toEqual({
            count: 12,
            file: 'frame000012.jpg',
        })
    })

    describe('convertNewFrameEvent', () => {
        it('parses the frame number', () => {
            const event = { action: 'newframe', status: 'success', frame: '3', framefile: 'frame000003.jpg' } as const

            expect(convertNewFrameEvent(event)).toEqual({ count: 3, file: 'frame000003.jpg' })
        })

        it('returns null for failed frames', () => {
            expect(convertNewFrameEvent({ action: 'newframe', status: 'error' })).toBeNull()
        })
    })

    describe('convertRenderEvent', () => {
        it('uses the progress of the event', () => {
            expect(convertRenderEvent({ action: 'render', status: 'running', progress: 42 }, 10)).toEqual({
                status: 'running',
                progress: 42,
                filename: '',
            })
        })

        it('keeps the current progress when a render is requested while rendering', () => {
            const event = { action: 'render', status: 'running', msg: 'render is already running' } as const

            expect(convertRenderEvent(event, 42).progress).toBe(42)
        })

        it('resets the progress and sets the file name on success', () => {
            const event = {
                action: 'render',
                status: 'success',
                msg: 'Rendering Video successful: timelapse_test.mp4',
                framecount: '10',
                filename: 'timelapse_test.mp4',
                printfile: 'test.gcode',
            } as const

            expect(convertRenderEvent(event, 99)).toEqual({
                status: 'success',
                progress: 0,
                filename: 'timelapse_test.mp4',
            })
        })
    })
})
