import type { TimelapseRenderStatus, TimelapseSettings } from '@/types/moonraker/TimelapseRPC'

export interface ServerTimelapseState {
    settings: TimelapseSettings
    lastFrame: ServerTimelapseStateLastFrame
    rendering: ServerTimelapseStateRendering
}

export interface ServerTimelapseStateLastFrame {
    /** Number of captured frames of the current print */
    count: number
    /** File name of the last frame in the `timelapse_frames` root. Empty if no frame was captured */
    file: string
}

export interface ServerTimelapseStateRendering {
    /** Status of the last render notification, `null` if no render was started */
    status: TimelapseRenderStatus | null
    /** Render progress (unit: percent, 0-100) */
    progress: number
    /** File name of the rendered video, only set on success */
    filename: string
}
