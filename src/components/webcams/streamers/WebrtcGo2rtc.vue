<template>
    <div class="webcamBackground" :style="wrapperStyle">
        <video
            v-show="status === 'connected'"
            ref="video"
            :style="webcamStyle"
            class="webcamImage"
            playsinline
            @loadedmetadata="onVideoDimensionsChange"
            @resize="onVideoDimensionsChange" />
        <v-btn
            v-if="enableAudio && status === 'connected'"
            icon
            small
            class="webcamMuteButton"
            :title="muted ? $t('Panels.WebcamPanel.Unmute') : $t('Panels.WebcamPanel.Mute')"
            @click.stop="toggleMute">
            <v-icon small>{{ muted ? mdiVolumeOff : mdiVolumeHigh }}</v-icon>
        </v-btn>
        <v-btn
            v-if="playbackBlocked && status === 'connected'"
            icon
            x-large
            class="webcamPlayButton"
            :title="$t('Panels.WebcamPanel.Play')"
            @click.stop="resumePlayback">
            <v-icon x-large>{{ mdiPlay }}</v-icon>
        </v-btn>
        <v-row v-if="status !== 'connected'">
            <v-col class="_webcam_webrtc_output text-center d-flex flex-column justify-center align-center">
                <v-progress-circular v-if="status === 'connecting'" indeterminate color="primary" class="mb-3" />
                <span class="mt-3">{{ statusOutput }}</span>
            </v-col>
        </v-row>
    </div>
</template>

<script lang="ts">
import { Component, Mixins, Prop, Ref, Watch } from 'vue-property-decorator'
import BaseMixin from '@/components/mixins/base'
import { GuiWebcamStateWebcam } from '@/store/gui/webcams/types'
import WebcamMixin from '@/components/mixins/webcam'
import { capitalize } from '@/plugins/helpers.ts'
import { mdiPlay, mdiVolumeHigh, mdiVolumeOff } from '@mdi/js'

const INTERACTION_EVENTS = ['click', 'keydown']

@Component
export default class WebrtcGo2rtc extends Mixins(BaseMixin, WebcamMixin) {
    mdiPlay = mdiPlay
    mdiVolumeHigh = mdiVolumeHigh
    mdiVolumeOff = mdiVolumeOff

    pc: RTCPeerConnection | null = null
    ws: WebSocket | null = null
    restartPause = 2000
    restartTimeout: ReturnType<typeof setTimeout> | null = null
    status: string = 'connecting'
    aspectRatio: number | null = null
    isDestroyed = false
    muted = true
    userMuted = false
    playbackBlocked = false

    @Prop({ type: Object, required: true }) readonly camSettings!: GuiWebcamStateWebcam
    @Prop({ type: String, default: null }) readonly printerUrl!: string | null
    @Prop({ type: String, default: null }) readonly page!: string | null
    @Ref() readonly video!: HTMLVideoElement

    mounted() {
        this.start()
    }

    // stop the video and close the streams if the component is going to be destroyed so we don't leave hanging streams
    beforeDestroy() {
        this.isDestroyed = true
        this.stop()
    }

    get wrapperStyle() {
        return this.getWrapperStyle(this.aspectRatio, this.camSettings.rotation)
    }

    get webcamStyle() {
        return {
            transform: this.generateTransform(
                this.camSettings.flip_horizontal ?? false,
                this.camSettings.flip_vertical ?? false,
                this.camSettings.rotation ?? 0,
                this.aspectRatio ?? 1
            ),
        }
    }

    get url() {
        // parse against a dummy base, so relative stream URLs can be manipulated with the URL API.
        const url = new URL(this.camSettings.stream_url, 'http://dummy')

        // if the urls is /api/webrtc, it has to be changed to /api/ws
        if (url.pathname.endsWith('/api/webrtc')) {
            url.pathname = url.pathname.slice(0, -'webrtc'.length) + 'ws'
        }
        // fallback if the "stream url" is used (like http://<host>/stream.html?src=<source>
        else if (!url.pathname.endsWith('/api/ws')) {
            url.pathname = url.pathname.replace(/[^/]*$/, '') + 'api/ws'
        }

        // create media types array
        const media = ['video']
        if (this.enableAudio) media.push('audio')

        url.searchParams.set('media', media.join('+'))

        // output a warning, if no src is set in the url
        if (!url.searchParams.has('src')) {
            this.log('no src set in url')
        }

        // keep user-entered absolute URLs, otherwise stay relative so convertUrl can resolve the host
        const lower = this.camSettings.stream_url.toLowerCase()
        const isAbsolute = lower.startsWith('http://') || lower.startsWith('https://')
        const outputUrl = isAbsolute ? url.toString() : url.pathname + url.search

        const wsUrl = new URL(this.convertUrl(outputUrl, this.printerUrl))
        wsUrl.protocol = this.$store.state.socket.protocol + ':'

        return wsUrl.toString()
    }

    get enableAudio() {
        // the farm card overlay covers the mute button and several printers could play at once
        if (this.page === 'farm') return false

        return this.camSettings.extra_data?.enableAudio ?? false
    }

    get statusOutput() {
        if (this.status === 'unsupported') return this.$t('Panels.WebcamPanel.BrowserNotSupported')

        return capitalize(this.status)
    }

    // stop and restart the video if the url changes
    @Watch('url')
    changedUrl() {
        this.start()
    }

    // stop and restart the video if enableAudio changes
    @Watch('enableAudio')
    changedEnableAudio() {
        this.start()
    }

    get expanded(): boolean {
        if (this.page !== 'dashboard') return true

        return this.$store.getters['gui/getPanelExpand']('webcam-panel', this.viewport) ?? false
    }

    // start or stop the video when the expand state changes (initial start happens in mounted)
    @Watch('expanded')
    expandChanged(newExpanded: boolean): void {
        if (!newExpanded) {
            this.stop()
            return
        }

        this.start()
    }

    log(msg: string, obj?: unknown) {
        if (obj) {
            window.console.log(`[WebRTC go2rtc] ${msg}`, obj)
            return
        }

        window.console.log(`[WebRTC go2rtc] ${msg}`)
    }

    // webrtc player methods
    // adapted from https://github.com/AlexxIT/go2rtc/blob/master/www/webrtc.html

    start() {
        // close any existing connection and cancel pending restarts before starting a new one
        this.clearRestartTimeout()
        this.terminate()
        if (this.isDestroyed || !this.expanded) return

        if (!this.webrtcSupported) {
            this.log('WebRTC is not supported by this browser')
            this.status = 'unsupported'
            return
        }

        if (!this.video) {
            this.scheduleRestart()
            return
        }

        this.log('connecting to ' + this.url)
        this.status = 'connecting'

        const pc = new RTCPeerConnection({
            iceServers: [{ urls: 'stun:stun.l.google.com:19302' }],
        })
        this.pc = pc

        const localTracks: MediaStreamTrack[] = []
        const kinds = ['video', 'audio']
        kinds.forEach((kind: string) => {
            const track = pc.addTransceiver(kind, { direction: 'recvonly' }).receiver.track
            if (track) localTracks.push(track)
        })
        this.video.srcObject = new MediaStream(localTracks)
        this.playVideo()

        const ws = new WebSocket(this.url)
        this.ws = ws

        pc.onicecandidate = (ev) => {
            if (this.pc !== pc || !ev.candidate || ws.readyState !== WebSocket.OPEN) return

            const msg = { type: 'webrtc/candidate', value: ev.candidate.candidate }
            ws.send(JSON.stringify(msg))
        }

        pc.onconnectionstatechange = () => {
            if (this.pc !== pc) return

            this.status = pc.connectionState.toString()
            this.log('connection state changed', this.status)

            if (['failed', 'disconnected'].includes(this.status)) this.scheduleRestart()
        }

        ws.onopen = () => this.onWebSocketOpen(pc, ws)
        ws.onmessage = (ev) => this.onWebSocketMessage(pc, ev)
        ws.onclose = (ev) => this.onWebSocketClose(ws, ev)
    }

    async onWebSocketOpen(pc: RTCPeerConnection, ws: WebSocket) {
        if (this.ws !== ws) return

        this.log('open')

        try {
            const offer = await pc.createOffer()
            if (this.pc !== pc) return

            await pc.setLocalDescription(offer)
            if (this.pc !== pc || ws.readyState !== WebSocket.OPEN) return

            const msg = { type: 'webrtc/offer', value: pc.localDescription?.sdp }
            ws.send(JSON.stringify(msg))
        } catch (err: unknown) {
            if (this.pc !== pc) return

            const message = err instanceof Error ? err.message : String(err)
            this.log('error creating offer: ' + message)
            this.scheduleRestart()
        }
    }

    onWebSocketMessage(pc: RTCPeerConnection, ev: MessageEvent) {
        if (this.pc !== pc) return

        const msg = JSON.parse(ev.data)
        const onError = (err: unknown) => {
            const message = err instanceof Error ? err.message : String(err)
            this.log(message)
        }

        if (msg.type === 'webrtc/candidate') {
            // a single invalid candidate is not fatal, the connection can still use the other ones
            pc.addIceCandidate({ candidate: msg.value, sdpMid: '0' }).catch(onError)
        } else if (msg.type === 'webrtc/answer') {
            // a rejected answer leaves the connection in 'new' state forever, so restart it
            pc.setRemoteDescription({ type: 'answer', sdp: msg.value }).catch((err: unknown) => {
                onError(err)
                if (this.pc === pc) this.scheduleRestart()
            })
        }
    }

    onWebSocketClose(ws: WebSocket, ev: CloseEvent) {
        if (this.ws !== ws) return

        this.log('close')
        this.status = 'disconnected'

        if (!ev.wasClean) this.scheduleRestart()
    }

    terminate() {
        this.removeInteractionListeners()
        this.playbackBlocked = false

        if (this.pc !== null) {
            this.log('terminating')
            this.pc.onicecandidate = null
            this.pc.onconnectionstatechange = null
            this.pc.close()
            this.pc = null
        }

        if (this.ws !== null) {
            // remove the handlers first, so the close event of this socket can't trigger a restart
            this.ws.onopen = null
            this.ws.onmessage = null
            this.ws.onclose = null
            this.ws.close()
            this.ws = null
        }

        if (this.video) this.video.srcObject = null
    }

    // stop the stream completely, without scheduling a restart
    stop() {
        this.clearRestartTimeout()
        this.terminate()
    }

    clearRestartTimeout() {
        if (this.restartTimeout === null) return

        clearTimeout(this.restartTimeout)
        this.restartTimeout = null
    }

    scheduleRestart() {
        if (this.restartTimeout !== null || this.isDestroyed) return

        this.terminate()

        this.restartTimeout = setTimeout(() => {
            this.restartTimeout = null
            this.start()
        }, this.restartPause)
    }

    onVideoDimensionsChange() {
        this.aspectRatio = this.updateAspectRatioFromVideo(this.video)
    }

    async playVideo(): Promise<void> {
        const muted = !this.enableAudio || this.userMuted
        this.playbackBlocked = false

        if (await this.tryPlay(muted)) return

        // the browser autoplay policy requires a user activation, retry on the next one
        this.addInteractionListeners()

        if (!muted && (await this.tryPlay(true))) {
            this.log('autoplay with sound blocked, playing muted until the next user interaction')
            return
        }

        this.log('autoplay blocked, waiting for user interaction')
        this.playbackBlocked = true
    }

    // returns false, if the browser autoplay policy blocked the playback
    async tryPlay(muted: boolean): Promise<boolean> {
        this.setMuted(muted)

        try {
            await this.video.play()
            return true
        } catch (error) {
            if (!(error instanceof DOMException)) throw error
            if (error.name === 'NotAllowedError') return false
            // a restart replaced the stream before playback started, the new stream handles its own playback
            if (error.name === 'AbortError') return true

            throw error
        }
    }

    setMuted(muted: boolean) {
        this.muted = muted
        if (this.video) this.video.muted = muted
    }

    toggleMute() {
        this.userMuted = !this.muted
        this.resumePlayback()
    }

    resumePlayback() {
        this.removeInteractionListeners()
        this.playVideo()
    }

    onUserInteraction() {
        // only activation triggering events lift the autoplay restriction (e.g. Escape does not)
        const activation = navigator.userActivation as UserActivation | undefined
        if (activation && !activation.isActive) return

        this.resumePlayback()
    }

    addInteractionListeners() {
        INTERACTION_EVENTS.forEach((event) => document.addEventListener(event, this.onUserInteraction))
    }

    removeInteractionListeners() {
        INTERACTION_EVENTS.forEach((event) => document.removeEventListener(event, this.onUserInteraction))
    }
}
</script>

<style scoped>
.webcamMuteButton {
    position: absolute;
    bottom: 0;
    left: 0;
    background: rgba(0, 0, 0, 0.8);
    border-radius: 0 5px 0 0;
}

.webcamPlayButton {
    position: absolute;
    top: 50%;
    left: 50%;
    transform: translate(-50%, -50%);
    background: rgba(0, 0, 0, 0.8);
}

html.theme--light .webcamMuteButton,
html.theme--light .webcamPlayButton {
    background: rgba(255, 255, 255, 0.7);
}

._webcam_webrtc_output {
    aspect-ratio: calc(3 / 2);
}
</style>
