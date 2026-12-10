import type { Webcam } from '@/types/moonraker/WebcamRPC'

export interface GuiWebcamState {
    webcams: GuiWebcamStateWebcam[]
}

export interface GuiWebcamStateWebcam extends Omit<Webcam, 'service' | 'extra_data'> {
    service: GuiWebcamStateWebcamService
    extra_data?: GuiWebcamStateWebcamExtraData
}

export type GuiWebcamStateWebcamService =
    | 'grid'
    | 'hlsstream'
    | 'html-video'
    | 'iframe'
    | 'jmuxer-stream'
    | 'mjpegstreamer'
    | 'mjpegstreamer-adaptive'
    | 'uv4l-mjpeg'
    | 'webrtc-camerastreamer'
    | 'webrtc-go2rtc'
    | 'webrtc-janus'
    | 'webrtc-mediamtx'

/** A type instead of an interface, so it can be assigned to the `Record<string, unknown>` of the Moonraker API */
export type GuiWebcamStateWebcamExtraData = {
    esp32Cam?: boolean
    control_url?: string
    enableAudio?: boolean
    hideFps?: boolean
    nozzleCrosshair?: boolean
    nozzleCrosshairColor?: string
    nozzleCrosshairSize?: number
}
