<template>
    <div>
        <template v-if="webcam.service === 'grid'">
            <v-container v-if="webcams" fluid class="pb-4">
                <v-row dense>
                    <v-col v-for="gridWebcam in webcams" :key="gridWebcam.name" class="col-12 col-md-6">
                        <webcam-wrapper-item
                            :webcam="gridWebcam"
                            :printer-url="printerUrl"
                            :show-fps="showFps"
                            :page="page"
                            :overlay-display-mode="overlayDisplayMode" />
                    </v-col>
                </v-row>
            </v-container>
        </template>
        <template v-else>
            <webcam-wrapper-item
                :webcam="webcam"
                :printer-url="printerUrl"
                :show-fps="showFps"
                :page="page"
                :overlay-display-mode="overlayDisplayMode" />
        </template>
    </div>
</template>

<script lang="ts">
import Component from 'vue-class-component'
import { Mixins, Prop } from 'vue-property-decorator'
import BaseMixin from '@/components/mixins/base'
import { GuiWebcamStateWebcam } from '@/store/gui/webcams/types'
import WebcamWrapperItem from '@/components/webcams/WebcamWrapperItem.vue'
import { WebcamOverlayDisplayMode } from '@/components/webcams/webcamOverlayTemplate'

@Component({
    components: {
        WebcamWrapperItem,
    },
})
export default class WebcamWrapper extends Mixins(BaseMixin) {
    @Prop({ type: Object, required: true }) webcam!: GuiWebcamStateWebcam
    @Prop({ type: Boolean, default: true }) showFps!: boolean
    @Prop({ type: String, default: null }) printerUrl!: string | null
    @Prop({ type: String, default: null }) page!: string | null
    @Prop({ type: String, default: 'auto' }) overlayDisplayMode!: WebcamOverlayDisplayMode

    get webcams(): GuiWebcamStateWebcam[] {
        return this.$store.getters['gui/webcams/getWebcams']
    }
}
</script>
