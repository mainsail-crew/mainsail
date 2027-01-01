<template>
    <div class="webcamBackground" :style="wrapperStyle">
        <video
            v-show="status === 'started'"
            ref="stream"
            class="webcamImage"
            :style="webcamStyle"
            autoplay
            muted
            playsinline
            @loadedmetadata="onVideoDimensionsChange"
            @resize="onVideoDimensionsChange" />
        <v-row v-if="status !== 'started'">
            <v-col class="_webcam_webrtc_output text-center d-flex flex-column justify-center align-center">
                <v-progress-circular v-if="status === 'connecting'" indeterminate color="primary" class="mb-3" />
                <span class="mt-3">{{ status }}</span>
            </v-col>
        </v-row>
    </div>
</template>

<script lang="ts">
import { Component, Mixins, Prop, Ref, Watch } from 'vue-property-decorator'
import { JanusJs, JanusSession, JanusStreamingPlugin } from 'typed_janus_js'
import BaseMixin from '@/components/mixins/base'
import { GuiWebcamStateWebcam } from '@/store/gui/webcams/types'
import WebcamMixin from '@/components/mixins/webcam'

type ConstructorOptions = ConstructorParameters<typeof JanusJs>[0]

const LOG_PREFIX = '[JanusStreamer]'
const logDebug = (...args: unknown[]) => window.console.debug(LOG_PREFIX, ...args)

@Component
export default class JanusStreamer extends Mixins(BaseMixin, WebcamMixin) {
    janusClient: JanusJs | null = null
    session: JanusSession | null = null
    handle: JanusStreamingPlugin | null = null
    useStun = false
    aspectRatio: null | number = null
    status: string = 'connecting'

    @Prop({ type: Object, required: true }) readonly camSettings!: GuiWebcamStateWebcam
    @Prop({ type: String, default: null }) readonly printerUrl!: string | null
    @Ref() readonly stream!: HTMLVideoElement

    get url() {
        const baseUrl = this.camSettings.stream_url
        let url = new URL(baseUrl, this.printerUrl === null ? this.hostUrl : this.printerUrl)
        url.port = '8188'
        url.protocol = this.printerUrl?.startsWith('https') ? 'wss' : 'ws'

        if (baseUrl.startsWith('ws') || baseUrl.startsWith('http')) {
            url = new URL(baseUrl)
            const pathnameParts = url.pathname.split('/')
            url.pathname = pathnameParts.slice(0, pathnameParts.length - 1).join('/')
        }

        return url
    }

    get wrapperStyle() {
        return this.getWrapperStyle(this.aspectRatio, this.camSettings.rotation)
    }

    get streamId() {
        const pathnameParts = new URL(this.camSettings.stream_url).pathname.split('/')
        return pathnameParts[pathnameParts.length - 1]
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

    get streamConfig() {
        const config: ConstructorOptions = {
            server: this.url.toString(),
        }

        if (this.useStun) {
            config.iceServers = [{ urls: ['stun:stun.l.google.com:19302'] }]
        }

        return config
    }

    async startStream() {
        this.janusClient = new JanusJs(this.streamConfig)
        await this.janusClient.init({ debug: false })
        this.session = await this.janusClient.createSession()
        // the types of the library require the option, even though it is optional
        this.handle = await this.session.attach<JanusStreamingPlugin>(JanusStreamingPlugin, { opaqueId: undefined })
        this.handle?.onMessage.subscribe(async ({ message, jsep }) => {
            if (message?.result?.status) {
                this.status = message.result.status
            }
            if (jsep) {
                const answer = await this.handle?.createAnswer({ jsep })
                this.handle?.send({ message: { request: 'start' }, jsep: answer })
            }
        })
        const remoteStream = new MediaStream()
        JanusJs.attachMediaStream(this.stream as HTMLMediaElement, remoteStream)
        this.handle?.onRemoteTrack.subscribe(({ on, track }) => {
            if (on) remoteStream.addTrack(track)
            else remoteStream.removeTrack(track)
        })
        this.handle.onIceState.subscribe((value) => {
            logDebug(`ICE state changed to ${value}`)
        })
        this.handle.onError.subscribe((value) => {
            this.status = `errored: ${JSON.stringify(value)}`
        })
        await this.handle.send({ message: { request: 'watch', id: parseInt(this.streamId!) } })
    }

    mounted() {
        this.startStream()
    }

    onVideoDimensionsChange() {
        this.aspectRatio = this.updateAspectRatioFromVideo(this.stream)
    }

    beforeDestroy() {
        this.session?.destroy({})
    }

    @Watch('url')
    async changedUrl() {
        await this.session?.destroy({})
        await this.startStream()
    }
}
</script>

<style scoped>
._webcam_webrtc_output {
    aspect-ratio: calc(3 / 2);
}
</style>
