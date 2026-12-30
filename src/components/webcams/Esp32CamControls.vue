<template>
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
</template>

<script lang="ts">
import Component from 'vue-class-component'
import { Mixins, Prop, Watch } from 'vue-property-decorator'
import BaseMixin from '@/components/mixins/base'
import WebcamMixin from '@/components/mixins/webcam'
import { GuiWebcamStateWebcam } from '@/store/gui/webcams/types'
import { esp32FetchStatus, esp32SetControl, resolveEsp32ControlBaseUrl } from '@/helpers/esp32CamApi'
import { mdiLightbulbOffOutline, mdiLightbulbOnOutline } from '@mdi/js'

@Component
export default class Esp32CamControls extends Mixins(BaseMixin, WebcamMixin) {
    mdiLightbulbOffOutline = mdiLightbulbOffOutline
    mdiLightbulbOnOutline = mdiLightbulbOnOutline

    lampValue = 0
    lastConfirmedLampValue = 0
    lampKnown = false
    lampBusy = false
    lampRequestSeq = 0

    @Prop({ required: true }) readonly camSettings!: GuiWebcamStateWebcam
    @Prop({ default: null }) readonly printerUrl!: string | null

    get controlBaseUrl(): string | null {
        const sourceUrl = this.camSettings.stream_url || this.camSettings.snapshot_url || ''
        const resolvedSource = sourceUrl ? this.convertUrl(sourceUrl, this.printerUrl) : ''
        const controlUrl = this.camSettings.extra_data?.control_url
        const controlUrlString = typeof controlUrl === 'string' ? controlUrl : undefined

        return resolveEsp32ControlBaseUrl(resolvedSource, controlUrlString)
    }

    get lampControlsVisible(): boolean {
        if (!this.controlBaseUrl) return false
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
        const baseUrl = this.controlBaseUrl
        if (!baseUrl) {
            this.lampKnown = false
            return
        }

        const seq = ++this.lampRequestSeq
        const status = await esp32FetchStatus(baseUrl)
        if (seq !== this.lampRequestSeq) return

        if (status?.lamp === undefined) {
            this.lampKnown = false
            return
        }

        this.lampKnown = true
        const normalized = status.lamp < 0 ? -1 : Math.min(100, Math.max(0, status.lamp))
        this.lampValue = normalized
        if (normalized >= 0) this.lastConfirmedLampValue = normalized
    }

    async setLamp(value: number) {
        this.lampValue = value
        await this.commitLamp(value)
    }

    async commitLamp(targetValue: number = this.lampValue) {
        if (this.lampBusy) return
        const baseUrl = this.controlBaseUrl
        if (!baseUrl) return

        const previousValue = this.lastConfirmedLampValue
        const seq = ++this.lampRequestSeq
        this.lampBusy = true
        try {
            await esp32SetControl(baseUrl, 'lamp', targetValue)
            const status = await esp32FetchStatus(baseUrl)
            if (seq !== this.lampRequestSeq) return

            if (status?.lamp !== undefined && status.lamp >= 0) {
                const actual = Math.min(100, Math.max(0, status.lamp))
                this.lampKnown = true
                this.lampValue = actual
                this.lastConfirmedLampValue = actual
            } else {
                this.lastConfirmedLampValue = targetValue
            }
        } catch (error) {
            if (seq === this.lampRequestSeq) {
                this.lampValue = previousValue
            }
            window.console.error('[Esp32CamControls] Failed to update lamp', error)
            this.$toast.error(error instanceof Error ? error.message : String(error))
        } finally {
            this.lampBusy = false
        }
    }
}
</script>
