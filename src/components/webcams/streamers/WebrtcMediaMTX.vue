<template>
    <div class="webcamBackground" :style="wrapperStyle">
        <video
            v-show="status === 'connected'"
            ref="video"
            :style="webcamStyle"
            class="webcamImage"
            autoplay
            playsinline
            muted
            @loadedmetadata="onVideoDimensionsChange"
            @resize="onVideoDimensionsChange" />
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

interface OfferData {
    iceUfrag: string
    icePwd: string
    medias: string[]
}

interface RTCIceServerWithCredentialType extends RTCIceServer {
    credentialType?: string
}

@Component
export default class WebrtcMediaMTX extends Mixins(BaseMixin, WebcamMixin) {
    pc: RTCPeerConnection | null = null
    restartTimeout: ReturnType<typeof setTimeout> | null = null
    status: string = 'connecting'
    eTag: string | null = null
    sessionUrl: string | null = null
    queuedCandidates: RTCIceCandidate[] = []
    offerData: OfferData = {
        iceUfrag: '',
        icePwd: '',
        medias: [],
    }
    RESTART_PAUSE = 2000
    aspectRatio: number | null = null
    // incremented on every terminate, so pending async steps of an old connection attempt can detect that they are stale
    connectionId = 0
    isDestroyed = false

    @Prop({ type: Object, required: true }) readonly camSettings!: GuiWebcamStateWebcam
    @Prop({ type: String, default: null }) readonly printerUrl!: string | null
    @Prop({ type: String, default: null }) readonly page!: string | null
    @Ref() readonly video!: HTMLVideoElement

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
        let baseUrl = this.camSettings.stream_url
        if (!baseUrl.endsWith('/')) baseUrl += '/'
        baseUrl += 'whep'

        return this.convertUrl(baseUrl, this.printerUrl)
    }

    // stop and restart the video if the url changes
    @Watch('url')
    changedUrl() {
        this.start()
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
            this.stop()
            return
        }

        this.start()
    }

    log(msg: string, obj?: unknown) {
        if (obj) {
            window.console.log(`[WebRTC mediamtx] ${msg}`, obj)
            return
        }

        window.console.log(`[WebRTC mediamtx] ${msg}`)
    }

    // webrtc player methods
    // adapted from https://github.com/bluenviron/mediamtx/blob/main/internal/core/webrtc_read_index.html

    unquoteCredential = (v: string) => JSON.parse(`"${v}"`)

    linkToIceServers(links: string | null): RTCIceServer[] {
        if (links === null) return []

        return links.split(', ').map((link) => {
            const m: RegExpMatchArray | null = link.match(
                /^<(.+?)>; rel="ice-server"(; username="(.*?)"; credential="(.*?)"; credential-type="password")?/i
            )

            // break if match is null
            if (m === null) return { urls: '' }

            const ret: RTCIceServerWithCredentialType = {
                urls: [m[1]],
            }

            if (m.length > 3) {
                ret.username = this.unquoteCredential(m[3])
                ret.credential = this.unquoteCredential(m[4])
                ret.credentialType = 'password'
            }

            return ret
        })
    }

    parseOffer(offer: string) {
        const ret: OfferData = {
            iceUfrag: '',
            icePwd: '',
            medias: [],
        }

        for (const line of offer.split('\r\n')) {
            if (line.startsWith('m=')) {
                ret.medias.push(line.slice('m='.length))
            } else if (ret.iceUfrag === '' && line.startsWith('a=ice-ufrag:')) {
                ret.iceUfrag = line.slice('a=ice-ufrag:'.length)
            } else if (ret.icePwd === '' && line.startsWith('a=ice-pwd:')) {
                ret.icePwd = line.slice('a=ice-pwd:'.length)
            }
        }

        return ret
    }

    generateSdpFragment(offerData: OfferData, candidates: RTCIceCandidate[]) {
        // I don't found a specification for this, but it seems to be the only way to make it work
        const candidatesByMedia: Record<number, RTCIceCandidate[]> = {}
        for (const candidate of candidates) {
            const mid = candidate.sdpMLineIndex
            if (mid === null) continue

            // create the array if it doesn't exist
            if (!(mid in candidatesByMedia)) candidatesByMedia[mid] = []
            candidatesByMedia[mid].push(candidate)
        }

        let frag = 'a=ice-ufrag:' + offerData.iceUfrag + '\r\n' + 'a=ice-pwd:' + offerData.icePwd + '\r\n'
        let mid = 0

        for (const media of offerData.medias) {
            if (candidatesByMedia[mid] !== undefined) {
                frag += 'm=' + media + '\r\n' + 'a=mid:' + mid + '\r\n'

                for (const candidate of candidatesByMedia[mid]) {
                    frag += 'a=' + candidate.candidate + '\r\n'
                }
            }

            mid++
        }

        return frag
    }

    async start() {
        // close any existing connection and cancel pending restarts before starting a new one
        this.clearRestartTimeout()
        this.terminate()
        if (this.isDestroyed || !this.expanded) return

        if (!this.webrtcSupported) {
            this.log('WebRTC is not supported by this browser')
            this.status = 'unsupported'
            return
        }

        const connectionId = this.connectionId
        const url = this.url
        this.status = 'connecting'
        this.log('requesting ICE servers from ' + url)

        try {
            const res = await fetch(url, { method: 'OPTIONS' })
            if (connectionId !== this.connectionId) return

            if (res.status !== 204) {
                this.log('error: Received bad status code:', res.status)
                this.scheduleRestart()
                return
            }

            await this.onIceServers(res, url, connectionId)
        } catch (err: unknown) {
            if (connectionId !== this.connectionId) return

            const message = err instanceof Error ? err.message : String(err ?? 'unknown error')
            this.log('error: ' + message)
            this.scheduleRestart()
        }
    }

    async onIceServers(res: Response, url: string, connectionId: number) {
        const iceServers = this.linkToIceServers(res.headers.get('Link'))
        this.log('ice servers:', iceServers)

        // https://webrtc.org/getting-started/unified-plan-transition-guide
        const pc = new RTCPeerConnection({
            iceServers,
            sdpSemantics: 'unified-plan',
        } as RTCConfiguration & { sdpSemantics?: string })
        this.pc = pc

        const direction = 'sendrecv'
        pc.addTransceiver('video', { direction })
        pc.addTransceiver('audio', { direction })

        pc.onicecandidate = (evt: RTCPeerConnectionIceEvent) => this.onLocalCandidate(evt, connectionId)
        pc.oniceconnectionstatechange = () => this.onConnectionState(pc)

        pc.ontrack = (evt) => {
            if (this.pc !== pc) return

            this.log('new track:', evt.track.kind)
            this.video.srcObject = evt.streams[0]
        }

        const offer = await pc.createOffer()
        if (connectionId !== this.connectionId) return

        await this.onLocalOffer(pc, offer, url, connectionId)
    }

    async onLocalOffer(pc: RTCPeerConnection, offer: RTCSessionDescriptionInit, url: string, connectionId: number) {
        const res = await fetch(url, {
            method: 'POST',
            headers: { 'Content-Type': 'application/sdp' },
            body: offer.sdp,
        })

        const location = res.headers.get('Location') ?? ''
        const sessionUrl = location !== '' ? `${url}/${location.substring(location.lastIndexOf('/') + 1)}` : null

        // this connection attempt is outdated, remove the session which was just created on the server
        if (connectionId !== this.connectionId) {
            if (res.status === 201 && sessionUrl !== null) this.deleteSession(sessionUrl)
            return
        }

        if (res.status !== 201) {
            this.log('error: Received bad status code:', res.status)
            this.scheduleRestart()
            return
        }

        this.sessionUrl = sessionUrl
        this.eTag = res.headers.get('ETag')
        // fallback for MediaMTX v1.0.x with broken ETag header
        if (res.headers.has('E-Tag')) this.eTag = res.headers.get('E-Tag')

        this.offerData = this.parseOffer(offer.sdp ?? '')
        await pc.setLocalDescription(offer)
        if (connectionId !== this.connectionId) return

        const sdp = await res.text()
        if (connectionId !== this.connectionId) return

        await pc.setRemoteDescription(new RTCSessionDescription({ type: 'answer', sdp }))
        if (connectionId !== this.connectionId) return

        if (this.queuedCandidates.length !== 0) {
            this.sendLocalCandidates(this.queuedCandidates, connectionId)
            this.queuedCandidates = []
        }
    }

    onConnectionState(pc: RTCPeerConnection) {
        if (this.pc !== pc || this.restartTimeout !== null) return

        this.status = pc.iceConnectionState
        this.log('peer connection state:', this.status)

        if (['disconnected', 'failed'].includes(this.status)) this.scheduleRestart()
    }

    onLocalCandidate(evt: RTCPeerConnectionIceEvent, connectionId: number) {
        if (connectionId !== this.connectionId || this.restartTimeout !== null) return
        if (evt.candidate === null) return

        // queue candidates until the session is established
        if (this.sessionUrl === null) {
            this.queuedCandidates.push(evt.candidate)
            return
        }

        this.sendLocalCandidates([evt.candidate], connectionId)
    }

    async sendLocalCandidates(candidates: RTCIceCandidate[], connectionId: number) {
        if (this.sessionUrl === null) {
            this.log('Session-URL is null')
            this.scheduleRestart()
            return
        }

        try {
            const res = await fetch(this.sessionUrl, {
                method: 'PATCH',
                headers: {
                    'Content-Type': 'application/trickle-ice-sdpfrag',
                    'If-Match': this.eTag,
                } as HeadersInit,
                body: this.generateSdpFragment(this.offerData, candidates),
            })
            if (connectionId !== this.connectionId) return

            if (res.status === 204) return

            if (res.status === 404) {
                this.log('stream not found')
                this.scheduleRestart()
                return
            }

            this.log(`bad status code ${res.status}`)
            this.scheduleRestart()
        } catch (err: unknown) {
            if (connectionId !== this.connectionId) return

            const message = err instanceof Error ? err.message : String(err)
            this.log(message)
            this.scheduleRestart()
        }
    }

    // remove the WHEP session on the server, so it doesn't stay open until it times out
    deleteSession(sessionUrl: string) {
        fetch(sessionUrl, { method: 'DELETE' })
            .then((res) => {
                if (!res.ok) this.log(`failed to delete WHEP session: bad status code ${res.status}`)
            })
            .catch((err) => this.log('failed to delete WHEP session', err))
    }

    // close the current connection and invalidate all pending async steps of it
    terminate() {
        this.connectionId++

        if (this.pc !== null) {
            this.log('terminating')
            this.pc.close()
            this.pc = null
        }

        if (this.sessionUrl !== null) {
            this.deleteSession(this.sessionUrl)
            this.sessionUrl = null
        }

        if (this.video) this.video.srcObject = null

        this.eTag = null
        this.queuedCandidates = []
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
            this.log('scheduling restart')
            this.restartTimeout = null
            this.start()
        }, this.RESTART_PAUSE)
    }

    onVideoDimensionsChange() {
        this.aspectRatio = this.updateAspectRatioFromVideo(this.video)
    }
}
</script>

<style scoped>
._webcam_webrtc_output {
    aspect-ratio: calc(3 / 2);
}
</style>
