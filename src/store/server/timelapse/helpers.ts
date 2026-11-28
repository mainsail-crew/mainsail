import type { ServerTimelapseStateLastFrame, ServerTimelapseStateRendering } from '@/store/server/timelapse/types'
import type {
    TimelapseLastFrameInfo,
    TimelapseNewFrameEvent,
    TimelapseRenderEvent,
} from '@/types/moonraker/TimelapseRPC'

/*
 * Logging
 */

const LOG_PREFIX = '[Server][Timelapse]'
export const logDebug = (...args: unknown[]) => window.console.debug(LOG_PREFIX, ...args)
export const logError = (...args: unknown[]) => window.console.error(LOG_PREFIX, ...args)

/*
 * Frames
 */

export const convertLastFrameInfo = (info: TimelapseLastFrameInfo): ServerTimelapseStateLastFrame => ({
    count: info.framecount,
    file: info.lastframefile,
})

/** Returns `null` for failed frames, because they have no frame number or file */
export const convertNewFrameEvent = (event: TimelapseNewFrameEvent): ServerTimelapseStateLastFrame | null => {
    if (event.status !== 'success') return null

    return { count: parseInt(event.frame), file: event.framefile }
}

/*
 * Rendering
 */

/**
 * Converts a render notification to the rendering state.
 * A render request while rendering is already running has no progress, so the current one is kept.
 */
export const convertRenderEvent = (
    event: TimelapseRenderEvent,
    currentProgress: number
): ServerTimelapseStateRendering => {
    const progress = 'progress' in event ? event.progress : currentProgress

    return {
        status: event.status,
        progress: event.status === 'running' ? progress : 0,
        filename: 'filename' in event ? event.filename : '',
    }
}
