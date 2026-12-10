<template>
    <div v-if="overlayText" class="webcamPrintOverlay">
        {{ overlayText }}
    </div>
</template>

<script lang="ts">
import Component from 'vue-class-component'
import { Mixins, Prop } from 'vue-property-decorator'
import BaseMixin from '@/components/mixins/base'
import { GuiWebcamStateWebcam } from '@/store/gui/webcams/types'
import {
    DEFAULT_WEBCAM_OVERLAY_TEMPLATE,
    resolveWebcamOverlayTemplate,
    WebcamOverlayDisplayMode,
} from '@/components/webcams/webcamOverlayTemplate'

@Component
export default class WebcamPrintOverlay extends Mixins(BaseMixin) {
    @Prop({ type: Object, required: true }) readonly webcam!: GuiWebcamStateWebcam
    @Prop({ type: String, default: 'auto' }) readonly overlayDisplayMode!: WebcamOverlayDisplayMode

    get overlayText(): string {
        if (this.overlayDisplayMode === 'hidden') return ''

        const config = this.webcam.extra_data?.printOverlay
        if (!config?.enabled) return ''

        const template = config.template?.trim() || DEFAULT_WEBCAM_OVERLAY_TEMPLATE

        return resolveWebcamOverlayTemplate(
            template,
            this.$store.state.printer ?? {},
            {
                printPercent: this.$store.getters['printer/printPercent'] ?? 0,
                estimatedTimeEtaFormatted: this.$store.getters['printer/estimatedTimeEtaFormatted'] ?? '--',
                printCurrentLayer: this.$store.getters['printer/printCurrentLayer'] ?? 0,
                printMaxLayers: this.$store.getters['printer/printMaxLayers'] ?? 0,
            },
            this.overlayDisplayMode
        )
    }
}
</script>

<style scoped>
.webcamPrintOverlay {
    position: absolute;
    top: 0;
    left: 0;
    right: 0;
    z-index: 2;
    background: rgba(0, 0, 0, 0.75);
    color: #fff;
    font-size: 14px;
    line-height: 1.4;
    padding: 6px 10px;
    border-bottom-right-radius: 5px;
    pointer-events: none;
    white-space: pre-wrap;
    word-break: break-word;
}

html.theme--light .webcamPrintOverlay {
    background: rgba(255, 255, 255, 0.85);
    color: #111;
}
</style>