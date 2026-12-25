<template>
    <div class="webcamBackground" :style="wrapperStyle">
        <video
            v-show="status === 'connected'"
            ref="stream"
            class="webcamImage"
            :style="webcamStyle"
            autoplay
            muted
            playsinline
            @loadedmetadata="onVideoDimensionsChange"
            @resize="onVideoDimensionsChange" />
        <webcam-nozzle-crosshair v-if="nozzleCrosshair" :webcam="camSettings" />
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
import { capitalize } from '@/plugins/helpers'
import WebcamNozzleCrosshair from '@/components/webcams/WebcamNozzleCrosshair.vue'

interface CameraStreamerResponse extends RTCSessionDescriptionInit {
    id: string
    iceServers?: RTCIceServer[]
}

@Component({
    components: { WebcamNozzleCrosshair },
})
export default class WebrtcCameraStreamer extends Mixins(BaseMixin, WebcamMixin) {
    pc: RTCPeerConnection | null = null
    useStun = true
    aspectRatio: null | number = null
    status: string = 'connecting'
    restartTimer: number | null = null

    @Prop({ type: Object, required: true }) readonly camSettings!: GuiWebcamStateWebcam
    @Prop({ type: String, default: null }) readonly printerUrl!: string | null
    @Prop({ type: String, default: null }) readonly page!: string | null
    @Ref() readonly stream!: HTMLVideoElement

    get url() {
        return this.convertUrl(this.camSettings?.stream_url, this.printerUrl)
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

    get nozzleCrosshair() {
        return this.camSettings.extra_data?.nozzleCrosshair ?? false
    }

    get expanded(): boolean {
        if (this.page !== 'dashboard') return true

        return this.$store.getters['gui/getPanelExpand']('webcam-panel', this.viewport) ?? false
    }

    get statusOutput() {
        if (this.status === 'unsupported') return this.$t('Panels.WebcamPanel.BrowserNotSupported')

        return capitalize(this.status)
    }

    // start or stop the video when the expanded state changes
    @Watch('expanded', { immediate: true })
    expandChanged(newExpanded: boolean): void {
        if (!newExpanded) {
            this.terminate()
            return
        }

        this.start()
    }

    // This WebRTC signaling pattern is designed for camera-streamer, a common webcam server the supports WebRTC.
    async start() {
        if (this.restartTimer) {
            this.log('Clearing restart timer before starting stream')
            window.clearTimeout(this.restartTimer)
        }

        if (!this.expanded) {
            this.log('Not expanded, not starting stream')
            return
        }

        if (!this.webrtcSupported) {
            this.log('WebRTC is not supported by this browser')
            this.status = 'unsupported'
            return
        }

        this.log(`Requesting ICE servers from ${this.url}`)

        try {
            const requestIceServers = this.useStun ? [{ urls: ['stun:stun.l.google.com:19302'] }] : null
            const response = await fetch(this.url, {
                body: JSON.stringify({ type: 'request', iceServers: requestIceServers, keepAlive: true }),
                method: 'POST',
            })

            if (this.useStun && response.status === 500) {
                const errorMessage = await response.text()
                this.log('Server returned 500 error, likely due to unsupported ICE server request.')
                this.log(`Serer error message: ${errorMessage}`)
                this.useStun = false
                this.restartStream()
                return
            }

            if (response.status !== 200) {
                this.log(`Failed to start stream: ${response.status}`)
                this.restartStream()
                return
            }

            const answer = await response.json()
            await this.onIceServers(answer)
        } catch (e) {
            this.log('Failed to start stream', e)
        }
    }

    async onIceServers(iceResponse: CameraStreamerResponse) {
        if (this.pc) this.pc.close()

        // It's important to set any ICE servers returned, which could include servers we requested or servers
        // setup by the server. But note that older versions of camera-streamer won't return this property.
        // https://webrtc.org/getting-started/unified-plan-transition-guide
        const peerConnectionConfig: RTCConfiguration & { sdpSemantics?: string } = {
            iceServers: iceResponse.iceServers ?? [],
            sdpSemantics: 'unified-plan',
        }
        this.pc = new RTCPeerConnection(peerConnectionConfig)

        this.pc.addTransceiver('video', { direction: 'recvonly' })

        if ('iceServers' in iceResponse) {
            this.pc.onicecandidate = (e: RTCPeerConnectionIceEvent) => this.onIceCandidate(e, iceResponse.id)
        } else {
            this.log('No ICE servers returned, so the current camera-streamer version may not support them')
        }

        this.pc.onconnectionstatechange = () => this.onConnectionStateChange()
        this.pc.ontrack = (e) => this.onTrack(e)
        this.pc.ondatachannel = (e) => this.onDataChannel(e)

        await this.pc?.setRemoteDescription(iceResponse)
        const answer = await this.pc.createAnswer()
        await this.pc.setLocalDescription(answer)

        const offer = this.pc.localDescription
        if (!offer) {
            this.log('Failed to create offer')
            this.restartStream()
            return
        }

        try {
            const response = await fetch(this.url, {
                body: JSON.stringify({
                    type: offer?.type,
                    id: iceResponse.id,
                    sdp: offer?.sdp,
                }),
                headers: { 'Content-Type': 'application/json' },
                method: 'POST',
            })
            if (response.status !== 200) {
                this.log(`Failed to send offer: ${response.status}`)
                this.restartStream()
            }
        } catch (e) {
            this.log('Failed to send offer', e)
            this.restartStream()
        }
    }

    async onIceCandidate(e: RTCPeerConnectionIceEvent, id: string) {
        if (!e.candidate) return

        try {
            const response = await fetch(this.url, {
                body: JSON.stringify({
                    id,
                    type: 'remote_candidate',
                    candidates: [e.candidate],
                }),
                headers: { 'Content-Type': 'application/json' },
                method: 'POST',
            })
            if (response.status !== 200) {
                this.log(`Failed to send ICE candidate: ${response.status}`)
                this.restartStream()
            }
        } catch (e) {
            this.log('Failed to send ICE candidate', e)
            this.restartStream()
        }
    }

    onConnectionStateChange() {
        this.status = this.pc?.connectionState ?? 'connecting'

        this.log(`State: ${this.status}`)

        if (['failed', 'disconnected'].includes(this.status)) {
            this.restartStream(5000)
        }
    }

    onTrack(e: RTCTrackEvent) {
        if (e.track.kind !== 'video') return

        this.stream.srcObject = e.streams[0]
    }

    onDataChannel(event: RTCDataChannelEvent) {
        const receiveChannel = event.channel

        this.log(`Data channel opened: ${receiveChannel.label}`)

        if (receiveChannel.label !== 'keepalive') {
            this.log(`Unknown data channel label: ${receiveChannel.label}`)
            return
        }

        receiveChannel.onmessage = (message) => {
            if (message.data !== 'ping') return

            receiveChannel.send('pong')
        }
    }

    log(msg: string, obj?: unknown) {
        const message = `[WebRTC camera-streamer] ${msg}`
        if (obj) {
            window.console.log(message, obj)
            return
        }

        window.console.log(message)
    }

    beforeDestroy() {
        this.terminate()
        if (this.restartTimer) window.clearTimeout(this.restartTimer)
    }

    terminate() {
        this.log('Terminating stream')
        this.pc?.close()
    }

    restartStream(delay = 500) {
        this.terminate()

        if (this.restartTimer) return

        this.restartTimer = window.setTimeout(async () => {
            this.restartTimer = null
            await this.start()
        }, delay)
    }

    onVideoDimensionsChange() {
        this.aspectRatio = this.updateAspectRatioFromVideo(this.stream)
    }

    @Watch('url')
    changedUrl() {
        this.restartStream()
    }
}
</script>

<style scoped>
._webcam_webrtc_output {
    aspect-ratio: calc(3 / 2);
}
</style>
