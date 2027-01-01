/**
 * Timelapse RPC Interface
 *
 * Timelapse is not a built-in Moonraker component, but a third-party component (moonraker-timelapse).
 * It is only available if the component is installed and `[timelapse]` is configured in moonraker.conf.
 * The plugin has no API documentation, so these types are based on its source code.
 *
 * @see https://github.com/mainsail-crew/moonraker-timelapse/blob/main/component/timelapse.py
 * @see https://github.com/mainsail-crew/moonraker-timelapse/blob/main/docs/configuration.md
 */
export interface TimelapseRPC {
    /**
     * Get timelapse settings.
     * Returns the current settings, including the settings that are fixed in moonraker.conf.
     */
    'machine.timelapse.get_settings': () => Promise<TimelapseSettings>

    /**
     * Update timelapse settings.
     * Changes one or more settings and stores them in the Moonraker database.
     *
     * Note: Unknown settings are silently ignored. Values are converted to the type of the
     * default value of a setting (str, bool, int or float). Moonraker does not check
     * `blockedsettings`, but the moonraker.conf values are applied again after a restart.
     */
    'machine.timelapse.post_settings': (params: Partial<TimelapseWritableSettings>) => Promise<TimelapseSettings>

    /**
     * Get last frame info.
     * Returns the number of captured frames and the file name of the last frame of the current print.
     */
    'machine.timelapse.lastframeinfo': () => Promise<TimelapseLastFrameInfo>

    /**
     * Render the timelapse.
     * Renders the captured frames to a video in the `timelapse` root.
     *
     * Note: The response is only sent after rendering has finished, which can take several minutes.
     * The progress is reported via `notify_timelapse_event`.
     */
    'machine.timelapse.render': () => Promise<TimelapseRenderResult>

    /**
     * Save the frames.
     * Packs the captured frames into a zip file in the `timelapse` root.
     */
    'machine.timelapse.saveframes': () => Promise<TimelapseSaveFramesResult>
}

/** Timelapse Mode */
export type TimelapseMode = 'layermacro' | 'hyperlapse'

/** Park position of the toolhead while taking a frame */
export type TimelapseParkPosition = 'center' | 'front_left' | 'front_right' | 'back_left' | 'back_right' | 'custom'

/**
 * Timelapse Settings
 *
 * @see https://github.com/mainsail-crew/moonraker-timelapse/blob/main/docs/configuration.md
 */
export interface TimelapseSettings {
    /** Enables the plugin. When disabled, frame macros are ignored and autorender is skipped */
    enabled: boolean
    /** `layermacro` takes a frame via macro (e.g. on layer change), `hyperlapse` every `hyperlapse_cycle` seconds */
    mode: TimelapseMode
    /** Name of the webcam the frames are taken from */
    camera: string
    /**
     * Snapshot url of the used webcam.
     * Note: Read-only, it is taken from the webcam (or moonraker.conf) and ignored by `post_settings`.
     */
    snapshoturl: string
    /** Delay before a frame is captured (unit: seconds) */
    stream_delay_compensation: number
    /** Enables verbose output of the macros */
    gcode_verbose: boolean
    /** Parks the toolhead before taking a frame */
    parkhead: boolean
    /** Park position of the toolhead */
    parkpos: TimelapseParkPosition
    /** Absolute X coordinate of the custom park position (unit: mm) */
    park_custom_pos_x: number
    /** Absolute Y coordinate of the custom park position (unit: mm) */
    park_custom_pos_y: number
    /** Relative Z coordinate of the custom park position (unit: mm) */
    park_custom_pos_dz: number
    /** Speed of the toolhead while parking (unit: mm/s) */
    park_travel_speed: number
    /** Retract speed while parking (unit: mm/s) */
    park_retract_speed: number
    /** Extrude speed when resuming the print (unit: mm/s) */
    park_extrude_speed: number
    /** Retract distance while parking (unit: mm) */
    park_retract_distance: number
    /** Extrude distance when resuming the print (unit: mm) */
    park_extrude_distance: number
    /** Additional idle time while parked (unit: seconds) */
    park_time: number
    /** Uses firmware retraction instead of the retract settings */
    fw_retract: boolean
    /** Interval between two frames in hyperlapse mode (unit: seconds) */
    hyperlapse_cycle: number
    /** Renders the video automatically at the end of a print */
    autorender: boolean
    /** Quality of the video, 0 (lossless) to 51 (worst) */
    constant_rate_factor: number
    /** Framerate of the video, ignored when `variable_fps` is enabled (unit: fps) */
    output_framerate: number
    /** Pixel format of the video (e.g. `yuv420p`) */
    pixelformat: string
    /** Python datetime format code used in the video file name */
    time_format_code: string
    /** Extra output parameters passed to ffmpeg */
    extraoutputparams: string
    /** Calculates the framerate from the frame count and `targetlength` */
    variable_fps: boolean
    /** Target length of the video for `variable_fps` (unit: seconds) */
    targetlength: number
    /** Minimum framerate for `variable_fps` (unit: fps) */
    variable_fps_min: number
    /** Maximum framerate for `variable_fps` (unit: fps) */
    variable_fps_max: number
    /**
     * Rotation of the video (unit: degrees).
     * Note: Overwritten by the webcam (or moonraker.conf) whenever the webcam config is reloaded.
     */
    rotation: number
    /**
     * Flips the video horizontally.
     * Note: Overwritten by the webcam (or moonraker.conf) whenever the webcam config is reloaded.
     */
    flip_x: boolean
    /**
     * Flips the video vertically.
     * Note: Overwritten by the webcam (or moonraker.conf) whenever the webcam config is reloaded.
     */
    flip_y: boolean
    /** Number of times the last frame is duplicated at the end of the video */
    duplicatelastframe: number
    /** Copies the last frame as a preview image next to the video */
    previewimage: boolean
    /** Packs the frames into a zip file at the end of a print */
    saveframes: boolean
    /**
     * Settings that are fixed in moonraker.conf and should not be changed by the frontend.
     * Note: Read-only, it is generated by Moonraker on startup.
     */
    blockedsettings: string[]
}

/** Settings that can be changed via `machine.timelapse.post_settings` */
export type TimelapseWritableSettings = Omit<TimelapseSettings, 'snapshoturl' | 'blockedsettings'>

/** Response of `machine.timelapse.lastframeinfo` */
export interface TimelapseLastFrameInfo {
    /** Number of captured frames of the current print */
    framecount: number
    /** File name of the last frame in the `timelapse_frames` root. Empty if no frame was captured */
    lastframefile: string
}

/**
 * Render status
 *
 * - `started`: ffmpeg was started
 * - `running`: Rendering is in progress (or was already running when a render was requested)
 * - `success`: The video was rendered successfully
 * - `error`: Rendering failed (or ffmpeg is not installed)
 * - `skipped`: There are no frames to render
 */
export type TimelapseRenderStatus = 'started' | 'running' | 'success' | 'error' | 'skipped'

/** ffmpeg settings used for rendering */
export interface TimelapseRenderSettings {
    /** Framerate of the video (unit: fps) */
    framerate: number
    /** Constant rate factor of the video */
    crf: number
    /** Pixel format of the video */
    pixelformat: string
}

/** Render was started */
export interface TimelapseRenderStartedEvent {
    action: 'render'
    status: 'started'
    /** Number of frames, including the duplicated last frames (sent as string) */
    framecount: string
    settings: TimelapseRenderSettings
}

/**
 * Render progress
 *
 * Note: A render request while rendering is already running also has the status `running`, but no
 * progress (see {@link TimelapseRenderRejectedEvent}).
 */
export interface TimelapseRenderProgressEvent {
    action: 'render'
    status: 'running'
    /** Render progress (unit: percent, 0-100) */
    progress: number
}

/** Render was requested, but could not be started (already running, no frames or ffmpeg is missing) */
export interface TimelapseRenderRejectedEvent {
    action: 'render'
    status: 'running' | 'skipped' | 'error'
    msg: string
}

/** Render has finished successfully */
export interface TimelapseRenderSuccessEvent {
    action: 'render'
    status: 'success'
    msg: string
    /** Number of frames, including the duplicated last frames (sent as string) */
    framecount: string
    /** File name of the video in the `timelapse` root */
    filename: string
    /** File name of the printed gcode file */
    printfile: string
    /** File name of the preview image in the `timelapse` root. Only set if `previewimage` is enabled */
    previewimage?: string
}

/** Render has failed */
export interface TimelapseRenderErrorEvent {
    action: 'render'
    status: 'error'
    msg: string
    /** Number of frames, including the duplicated last frames (sent as string) */
    framecount: string
    /** Note: Not removed from the result on errors, unlike on success */
    settings: TimelapseRenderSettings
    /** The ffmpeg command */
    cmd: string
    /** The last output of ffmpeg */
    cmdresponse: string
}

/** Response of `machine.timelapse.render`, which is also sent as the final render notification */
export type TimelapseRenderResult =
    TimelapseRenderRejectedEvent | TimelapseRenderSuccessEvent | TimelapseRenderErrorEvent

/** All render notifications */
export type TimelapseRenderEvent = TimelapseRenderStartedEvent | TimelapseRenderProgressEvent | TimelapseRenderResult

/** A new frame was captured */
export interface TimelapseNewFrameSuccessEvent {
    action: 'newframe'
    status: 'success'
    /** Number of the frame (sent as string) */
    frame: string
    /** File name of the frame in the `timelapse_frames` root */
    framefile: string
}

/** Capturing a new frame has failed */
export interface TimelapseNewFrameErrorEvent {
    action: 'newframe'
    status: 'error'
}

/** All new frame notifications */
export type TimelapseNewFrameEvent = TimelapseNewFrameSuccessEvent | TimelapseNewFrameErrorEvent

/**
 * Response of `machine.timelapse.saveframes`
 *
 * Note: If there are no frames or saving is already running, Moonraker only returns the action
 * without status or message.
 */
export interface TimelapseSaveFramesResult {
    action: 'saveframes'
    status?: 'finished'
    /** File name of the zip file in the `timelapse` root */
    zipfile?: string
}

/**
 * Payload of the notify_timelapse_event notification.
 * Emitted when a frame was captured and during rendering. Saving frames emits no notification.
 */
export type TimelapseNotification = TimelapseNewFrameEvent | TimelapseRenderEvent
