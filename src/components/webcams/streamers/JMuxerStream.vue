<template>
    <div class="webcamBackground" :style="wrapperStyle">
        <video
            ref="video"
            autoplay
            :style="webcamStyle"
            class="webcamImage"
            @loadedmetadata="onVideoDimensionsChange"
            @resize="onVideoDimensionsChange" />
        <v-row v-if="status !== 'connected'">
            <v-col class="_webcam_jmuxer_output text-center d-flex flex-column justify-center align-center">
                <v-progress-circular v-if="status === 'connecting'" indeterminate color="primary" class="mb-3" />
                <span class="mt-3">{{ status }}</span>
            </v-col>
        </v-row>
    </div>
</template>

<script lang="ts">
import JMuxer from 'jmuxer'
import { Component, Mixins, Prop, Ref, Watch } from 'vue-property-decorator'
import BaseMixin from '@/components/mixins/base'
import { GuiWebcamStateWebcam } from '@/store/gui/webcams/types'
import WebcamMixin from '@/components/mixins/webcam'

const LOG_PREFIX = '[JMuxerStreamer]'
const logDebug = (...args: unknown[]) => window.console.debug(LOG_PREFIX, ...args)
const logError = (...args: unknown[]) => window.console.error(LOG_PREFIX, ...args)

@Component
export default class JMuxerStreamer extends Mixins(BaseMixin, WebcamMixin) {
    jmuxer: JMuxer | null = null
    ws: WebSocket | null = null
    status: string = 'connecting'
    aspectRatio: number | null = null

    @Prop({ type: Object, required: true }) readonly camSettings!: GuiWebcamStateWebcam
    @Prop({ type: String, default: null }) readonly printerUrl!: string | null
    @Ref() readonly video!: HTMLVideoElement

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

    mounted() {
        this.play()
    }

    play() {
        this.status = 'connecting'
        this.stop()

        // Only websocket streams supported
        if (!this.url.startsWith('ws://') && !this.url.startsWith('wss://')) {
            logError('only websocket streams supported (ws://.. or wss://..)')
            this.status = 'error'
            return
        }

        const targetFps = this.camSettings.target_fps || 10

        this.jmuxer = new JMuxer({
            node: this.video,
            mode: 'video',
            flushingTime: 0,
            fps: targetFps,
            // debug: true,
            onReady: () => {
                this.status = 'connected'
                logDebug('ready')
            },
            onError: (data: unknown) => {
                this.status = 'error'
                logError('error:', data)
            },
        })

        const ws = new WebSocket(this.url)
        this.ws = ws
        ws.binaryType = 'arraybuffer'
        ws.addEventListener('message', (event) => {
            if (this.ws !== ws) return

            this.jmuxer?.feed({
                video: new Uint8Array(event.data),
            })
        })

        ws.addEventListener('error', (event) => {
            // ignore errors of an already replaced socket (e.g. closed while still connecting)
            if (this.ws !== ws) return

            this.status = 'error'
            logError('ws error:', event)
        })
    }

    stop() {
        this.ws?.close()
        this.ws = null
        this.jmuxer?.destroy()
        this.jmuxer = null
    }

    beforeDestroy() {
        this.stop()
    }

    @Watch('camSettings', { deep: true })
    onCamSettingsChanged() {
        // restart stream, when camSettings change
        this.play()
    }

    onVideoDimensionsChange() {
        this.aspectRatio = this.updateAspectRatioFromVideo(this.video)
    }
}
</script>

<style scoped>
._webcam_jmuxer_output {
    aspect-ratio: calc(3 / 2);
}
</style>
