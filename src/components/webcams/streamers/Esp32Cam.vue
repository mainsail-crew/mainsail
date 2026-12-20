<template>
    <div>
        <v-toolbar v-if="lampControlsVisible" class="px-2" dense flat>
            <span class="text-caption mr-2">{{ $t('Panels.WebcamPanel.Esp32Lamp') }}</span>
            <v-btn icon small :disabled="lampBusy" @click="setLamp(0)">
                <v-icon small>{{ mdiLightbulbOffOutline }}</v-icon>
            </v-btn>
            <v-slider
                v-model="lampValue"
                class="mx-2 align-center"
                dense
                hide-details
                :disabled="lampBusy"
                :max="100"
                :min="0"
                @change="commitLamp" />
            <v-btn icon small :disabled="lampBusy" @click="setLamp(100)">
                <v-icon small>{{ mdiLightbulbOnOutline }}</v-icon>
            </v-btn>
        </v-toolbar>
        <mjpegstreamer
            :cam-settings="camSettings"
            :page="page"
            :printer-url="printerUrl"
            :show-fps="showFps" />
    </div>
</template>

<script lang="ts">
import Component from 'vue-class-component'
import { Mixins, Prop, Watch } from 'vue-property-decorator'
import BaseMixin from '@/components/mixins/base'
import WebcamMixin from '@/components/mixins/webcam'
import { GuiWebcamStateWebcam } from '@/store/gui/webcams/types'
import Mjpegstreamer from '@/components/webcams/streamers/Mjpegstreamer.vue'
import { esp32FetchStatus, esp32SetControl, resolveEsp32ControlBaseUrl } from '@/helpers/esp32CamApi'
import { mdiLightbulbOffOutline, mdiLightbulbOnOutline } from '@mdi/js'

@Component({
    components: {
        Mjpegstreamer,
    },
})
export default class Esp32Cam extends Mixins(BaseMixin, WebcamMixin) {
    mdiLightbulbOffOutline = mdiLightbulbOffOutline
    mdiLightbulbOnOutline = mdiLightbulbOnOutline

    lampValue = 0
    lampKnown = false
    lampBusy = false

    @Prop({ required: true }) readonly camSettings!: GuiWebcamStateWebcam
    @Prop({ default: null }) readonly printerUrl!: string | null
    @Prop({ default: true }) readonly showFps!: boolean
    @Prop({ type: String, default: null }) readonly page!: string | null

    get controlBaseUrl(): string {
        const streamUrl = this.convertUrl(this.camSettings.stream_url, this.printerUrl)
        const controlUrl = this.camSettings.extra_data?.control_url
        const controlUrlString = typeof controlUrl === 'string' ? controlUrl : undefined

        return resolveEsp32ControlBaseUrl(streamUrl, controlUrlString)
    }

    get lampControlsVisible(): boolean {
        if (this.lampKnown && this.lampValue < 0) return false

        return true
    }

    mounted() {
        void this.refreshLampStatus()
    }

    @Watch('camSettings', { deep: true })
    camSettingsChanged() {
        void this.refreshLampStatus()
    }

    async refreshLampStatus() {
        const status = await esp32FetchStatus(this.controlBaseUrl)
        if (status?.lamp === undefined) {
            this.lampKnown = false
            return
        }

        this.lampKnown = true
        this.lampValue = status.lamp < 0 ? -1 : Math.min(100, Math.max(0, status.lamp))
    }

    async setLamp(value: number) {
        this.lampValue = value
        await this.commitLamp()
    }

    async commitLamp() {
        if (this.lampBusy) return

        this.lampBusy = true
        try {
            await esp32SetControl(this.controlBaseUrl, 'lamp', this.lampValue)
        } finally {
            this.lampBusy = false
        }
    }
}
</script>