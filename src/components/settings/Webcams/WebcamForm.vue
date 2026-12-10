<template>
    <v-form ref="webcamForm" v-model="valid" v-observe-visibility="visibilityChanged" @submit.prevent="submit">
        <v-card-title>{{ title }}</v-card-title>
        <v-card-text>
            <v-row>
                <v-col class="col-12 col-sm-6">
                    <v-row>
                        <v-col class="d-flex">
                            <v-item-group>
                                <v-menu v-model="selectIcon" :offset-y="true" title="Icon">
                                    <template #activator="{ on, attrs }">
                                        <v-btn
                                            class="px-2 mr-2 _transition _menu-button"
                                            color="transparent"
                                            v-bind="attrs"
                                            elevation="0"
                                            :ripple="false"
                                            v-on="on">
                                            <v-icon>{{ convertWebcamIcon(webcam.icon) }}</v-icon>
                                            <v-icon :class="classIconButtonArrow" class="pl-1 mr-n2">
                                                {{ mdiMenuDown }}
                                            </v-icon>
                                        </v-btn>
                                    </template>
                                    <v-list dense class="py-0">
                                        <v-list-item
                                            v-for="icon of iconItems"
                                            :key="icon.value"
                                            link
                                            @click="webcam.icon = icon.value">
                                            <v-list-item-icon class="mr-2">
                                                <v-icon small class="mt-1">
                                                    {{ convertWebcamIcon(icon.value) }}
                                                </v-icon>
                                            </v-list-item-icon>
                                            <v-list-item-content>
                                                <v-list-item-title v-text="icon.text" />
                                            </v-list-item-content>
                                        </v-list-item>
                                    </v-list>
                                </v-menu>
                            </v-item-group>
                            <v-text-field
                                v-model="webcam.name"
                                :label="$t('Settings.WebcamsTab.Name')"
                                hide-details="auto"
                                outlined
                                :rules="[rules.required, rules.unique]"
                                class="_webcam-settings-name-field"
                                dense />
                        </v-col>
                    </v-row>
                    <v-row>
                        <v-col class="py-2">
                            <v-text-field
                                v-model="webcam.stream_url"
                                :label="$t('Settings.WebcamsTab.UrlStream')"
                                hide-details="auto"
                                outlined
                                dense
                                :rules="rulesStreamUrl" />
                        </v-col>
                    </v-row>
                    <v-row>
                        <v-col class="py-2">
                            <v-text-field
                                v-model="webcam.snapshot_url"
                                :label="$t('Settings.WebcamsTab.UrlSnapshot')"
                                hide-details="auto"
                                outlined
                                dense
                                :rules="rulesSnapshotUrl" />
                        </v-col>
                    </v-row>
                    <v-row>
                        <v-col class="py-2">
                            <v-select
                                v-model="webcam.service"
                                :items="serviceItems"
                                hide-details
                                outlined
                                dense
                                :label="$t('Settings.WebcamsTab.Service')" />
                        </v-col>
                    </v-row>
                    <v-row v-if="hasTargetFps || hasRotate">
                        <v-col v-if="hasAspectRatio" class="py-2">
                            <v-text-field
                                v-model="webcam.aspect_ratio"
                                :label="$t('Settings.WebcamsTab.AspectRatio')"
                                hide-details="auto"
                                outlined
                                dense
                                :rules="[rules.required, rules.aspect]" />
                        </v-col>
                        <v-col v-if="hasTargetFps" class="py-2 col-6">
                            <v-text-field
                                v-model="webcam.target_fps"
                                outlined
                                dense
                                hide-details
                                :label="$t('Settings.WebcamsTab.TargetFPS')" />
                        </v-col>
                        <v-col v-if="hasRotate" class="py-2 col-6">
                            <v-select
                                v-model="webcam.rotation"
                                :items="rotationItems"
                                outlined
                                dense
                                hide-details
                                :label="$t('Settings.WebcamsTab.Rotate')" />
                        </v-col>
                    </v-row>
                    <v-row v-if="hasFpsCounter">
                        <v-col class="pt-1 pb-3">
                            <v-checkbox
                                v-model="hideFps"
                                class="mt-1"
                                hide-details
                                :label="$t('Settings.WebcamsTab.HideFps')" />
                        </v-col>
                    </v-row>
                    <v-row>
                        <v-col class="pt-0 pb-2">
                            <div class="v-label v-label--active text-subtitle-1">
                                {{ $t('Settings.WebcamsTab.PrintOverlayTitle') }}
                            </div>
                        </v-col>
                    </v-row>
                    <v-row class="mt-0">
                        <v-col class="py-0 col-12">
                            <v-checkbox
                                v-model="printOverlayEnabled"
                                class="mt-1"
                                hide-details
                                :label="$t('Settings.WebcamsTab.Enable')" />
                        </v-col>
                    </v-row>
                    <v-row v-if="printOverlayEnabled" class="mt-0">
                        <v-col class="pt-0 pb-3 col-12">
                            <v-textarea
                                v-model="printOverlayTemplate"
                                outlined
                                dense
                                auto-grow
                                rows="2"
                                hide-details
                                :label="$t('Settings.WebcamsTab.PrintOverlayTemplate')"
                                :placeholder="printOverlayPlaceholder" />
                        </v-col>
                    </v-row>
                    <v-row v-if="hasAudioOption">
                        <v-col class="pt-1 pb-3">
                            <v-checkbox
                                v-model="enableAudio"
                                class="mt-1"
                                hide-details
                                :label="$t('Settings.WebcamsTab.EnableAudio')" />
                        </v-col>
                    </v-row>
                    <v-row>
                        <v-col class="pt-1 pb-3">
                            <div class="v-label v-label--active text-subtitle-1">
                                {{ $t('Settings.WebcamsTab.FlipWebcam') }}
                            </div>
                        </v-col>
                    </v-row>
                    <v-row class="mt-0">
                        <v-col class="py-0">
                            <v-checkbox
                                v-model="webcam.flip_horizontal"
                                class="mt-1"
                                hide-details
                                :label="$t('Settings.WebcamsTab.Horizontally')" />
                        </v-col>
                        <v-col class="py-0">
                            <v-checkbox
                                v-model="webcam.flip_vertical"
                                class="mt-1"
                                hide-details
                                :label="$t('Settings.WebcamsTab.Vertically')" />
                        </v-col>
                    </v-row>
                    <template v-if="nozzleCrosshairAvialable">
                        <v-row>
                            <v-col class="pt-3 pb-3">
                                <div class="v-label v-label--active text-subtitle-1">
                                    {{ $t('Settings.WebcamsTab.NozzleCrosshair') }}:
                                </div>
                            </v-col>
                        </v-row>
                        <v-row class="mt-0">
                            <v-col class="py-0">
                                <v-checkbox
                                    v-model="nozzleCrosshair"
                                    class="mt-1"
                                    hide-details
                                    :label="$t('Settings.WebcamsTab.Enable')" />
                            </v-col>
                            <v-col v-if="nozzleCrosshair" class="py-0">
                                <v-menu bottom left offset-y :close-on-content-click="false">
                                    <template #activator="{ on, attrs }">
                                        <v-btn
                                            v-bind="attrs"
                                            :color="nozzleCrosshairColor"
                                            class="minwidth-0 px-5"
                                            small
                                            v-on="on" />
                                    </template>
                                    <v-color-picker
                                        :value="nozzleCrosshairColor"
                                        hide-mode-switch
                                        mode="rgba"
                                        @update:color="updateLogoColor" />
                                </v-menu>
                                <div class="v-label v-label--active text-subtitle-1 d-inline-block ml-2 mt-2">
                                    {{ $t('Settings.WebcamsTab.Color') }}
                                </div>
                            </v-col>
                        </v-row>
                        <v-row v-if="nozzleCrosshair">
                            <v-col>
                                <v-slider
                                    v-model="nozzleCrosshairSize"
                                    :max="1"
                                    :min="0.01"
                                    :step="0.01"
                                    thumb-label
                                    thumb-size="24"
                                    hide-details
                                    :label="$t('Settings.WebcamsTab.Size')" />
                            </v-col>
                        </v-row>
                    </template>
                </v-col>
                <v-col class="col-12 col-sm-6 text-center" align-self="center">
                    <webcam-wrapper
                        v-if="showPreviewWebcam"
                        :webcam="previewWebcam"
                        page="settings"
                        overlay-display-mode="dummy" />
                </v-col>
            </v-row>
        </v-card-text>
        <v-card-actions class="d-flex justify-end">
            <v-btn text @click="closeForm">{{ $t('Buttons.Cancel') }}</v-btn>
            <v-btn color="primary" text type="submit" :disabled="!valid">{{ actionButtonText }}</v-btn>
        </v-card-actions>
    </v-form>
</template>

<script lang="ts">
import { Component, Mixins, Prop, Watch } from 'vue-property-decorator'
import BaseMixin from '@/components/mixins/base'
import SettingsRow from '@/components/settings/SettingsRow.vue'
import { mdiDelete, mdiPencil, mdiMenuDown } from '@mdi/js'
import WebcamMixin from '@/components/mixins/webcam'
import { GuiWebcamStateWebcam } from '@/store/gui/webcams/types'
import { DEFAULT_WEBCAM_OVERLAY_TEMPLATE } from '@/components/webcams/webcamOverlayTemplate'

@Component({
    components: {
        SettingsRow,
    },
})
export default class WebcamForm extends Mixins(BaseMixin, WebcamMixin) {
    mdiPencil = mdiPencil
    mdiDelete = mdiDelete
    mdiMenuDown = mdiMenuDown

    @Prop({ type: Object, required: true }) private webcam!: GuiWebcamStateWebcam
    @Prop({ type: String, default: 'create' }) readonly type!: 'create' | 'edit'

    selectIcon = false
    valid = false
    oldWebcamName = ''

    showPreviewWebcam = false
    previewWebcam: GuiWebcamStateWebcam = {} as GuiWebcamStateWebcam
    previewDebounce: ReturnType<typeof setTimeout> | null = null

    rules = {
        required: (value: string) => value !== '' || this.$t('Settings.WebcamsTab.Required'),
        unique: (value: string) => !this.existsWebcamName(value) || this.$t('Settings.WebcamsTab.NameAlreadyExists'),
        aspect: (value: string) => {
            const match = value.toString().match(/^(\d+)\s*[:/]\s*(\d+)$/)
            if (!match) return this.$t('Settings.WebcamsTab.InvalidAspectRatio')

            const width = parseInt(match[1])
            const height = parseInt(match[2])

            if (width < 1 || height < 1) return this.$t('Settings.WebcamsTab.InvalidAspectRatio')

            return true
        },
    }

    get webcams() {
        return this.$store.state.gui.webcams?.webcams ?? []
    }

    get title() {
        if (this.type === 'create') return this.$t('Settings.WebcamsTab.CreateWebcam')

        return this.$t('Settings.WebcamsTab.EditWebcam')
    }

    get actionButtonText() {
        if (this.type === 'create') return this.$t('Settings.WebcamsTab.SaveWebcam')

        return this.$t('Settings.WebcamsTab.UpdateWebcam')
    }

    get rotationItems() {
        const options = [0, 90, 180, 270]
        const output: { value: number; text: string }[] = []

        options.forEach((value: number) => {
            output.push({ value, text: `${value}°` })
        })

        return output
    }

    get rulesStreamUrl() {
        const rules = []

        if (this.webcam.service !== 'mjpegstreamer-adaptive') {
            rules.push(this.rules.required)
        }

        return rules
    }

    get rulesSnapshotUrl() {
        const rules = []

        if (this.webcam.service === 'mjpegstreamer-adaptive') {
            rules.push(this.rules.required)
        }

        return rules
    }

    get serviceItems() {
        return [
            { value: 'mjpegstreamer', text: this.$t('Settings.WebcamsTab.Mjpegstreamer') },
            { value: 'mjpegstreamer-adaptive', text: this.$t('Settings.WebcamsTab.MjpegstreamerAdaptive') },
            { value: 'uv4l-mjpeg', text: this.$t('Settings.WebcamsTab.Uv4lMjpeg') },
            { value: 'html-video', text: this.$t('Settings.WebcamsTab.HtmlVideo') },
            { value: 'iframe', text: this.$t('Settings.WebcamsTab.HtmlIframe') },
            { value: 'webrtc-camerastreamer', text: this.$t('Settings.WebcamsTab.WebrtcCameraStreamer') },
            { value: 'webrtc-go2rtc', text: this.$t('Settings.WebcamsTab.WebrtcGo2rtc') },
            { value: 'webrtc-mediamtx', text: this.$t('Settings.WebcamsTab.WebrtcMediaMTX') },
            { value: 'hlsstream', text: this.$t('Settings.WebcamsTab.Hlsstream') },
            { value: 'jmuxer-stream', text: this.$t('Settings.WebcamsTab.JMuxerStream') },
            { value: 'webrtc-janus', text: this.$t('Settings.WebcamsTab.WebrtcJanus') },
        ]
    }

    get iconItems() {
        return [
            { value: 'mdiPrinter3d', text: this.$t('Settings.WebcamsTab.IconPrinter') },
            { value: 'mdiPrinter3dNozzle', text: this.$t('Settings.WebcamsTab.IconNozzle') },
            { value: 'mdiRadiatorDisabled', text: this.$t('Settings.WebcamsTab.IconBed') },
            { value: 'mdiWebcam', text: this.$t('Settings.WebcamsTab.IconCam') },
            { value: 'mdiAlbum', text: this.$t('Settings.WebcamsTab.IconFilament') },
            { value: 'mdiDoor', text: this.$t('Settings.WebcamsTab.IconDoor') },
            { value: 'mdiRaspberryPi', text: this.$t('Settings.WebcamsTab.IconMcu') },
            { value: 'mdiCampfire', text: this.$t('Settings.WebcamsTab.IconHot') },
        ]
    }

    get classIconButtonArrow() {
        const classes = ['_transition']

        if (this.selectIcon) classes.push('_rotate-180')

        return classes
    }

    get hasTargetFps() {
        return ['mjpegstreamer-adaptive', 'jmuxer-stream'].includes(this.webcam.service)
    }

    get hasRotate() {
        return [
            'hlsstream',
            'html-video',
            'iframe',
            'jmuxer-stream',
            'mjpegstreamer',
            'mjpegstreamer-adaptive',
            'uv4l-mjpeg',
            'webrtc-camerastreamer',
            'webrtc-go2rtc',
            'webrtc-janus',
            'webrtc-mediamtx',
        ].includes(this.webcam.service)
    }

    get hasFpsCounter() {
        return ['mjpegstreamer', 'mjpegstreamer-adaptive'].includes(this.webcam.service)
    }

    get hasAspectRatio() {
        return ['iframe'].includes(this.webcam.service)
    }

    get hasAudioOption() {
        return ['webrtc-go2rtc'].includes(this.webcam.service)
    }

    printOverlayPlaceholder = DEFAULT_WEBCAM_OVERLAY_TEMPLATE

    get printOverlayEnabled() {
        return this.webcam.extra_data?.printOverlay?.enabled ?? false
    }

    set printOverlayEnabled(newVal: boolean) {
        this.setPrintOverlay({ enabled: newVal })
    }

    get printOverlayTemplate() {
        return this.webcam.extra_data?.printOverlay?.template ?? ''
    }

    set printOverlayTemplate(newVal: string) {
        this.setPrintOverlay({ template: newVal })
    }

    setPrintOverlay(patch: { enabled?: boolean; template?: string }) {
        this.webcam.extra_data = {
            ...(this.webcam.extra_data ?? {}),
            printOverlay: {
                ...(this.webcam.extra_data?.printOverlay ?? {}),
                ...patch,
            },
        }
    }

    get hideFps() {
        return this.webcam.extra_data?.hideFps ?? false
    }

    set hideFps(newVal) {
        if (!('extra_data' in this.webcam)) {
            this.webcam.extra_data = {
                hideFps: newVal,
            }

            return
        }

        this.webcam.extra_data!.hideFps = newVal
    }

    get enableAudio() {
        return this.webcam.extra_data?.enableAudio ?? false
    }

    set enableAudio(newVal) {
        if (!('extra_data' in this.webcam)) {
            this.webcam.extra_data = {
                enableAudio: newVal,
            }

            return
        }

        this.webcam.extra_data!.enableAudio = newVal
    }

    get nozzleCrosshairAvialable() {
        return ['mjpegstreamer', 'mjpegstreamer-adaptive', 'webrtc-camerastreamer'].includes(this.webcam.service)
    }

    get nozzleCrosshair() {
        return this.webcam.extra_data?.nozzleCrosshair ?? false
    }

    set nozzleCrosshair(newVal) {
        const extraData = { ...(this.webcam.extra_data ?? {}) }
        extraData.nozzleCrosshair = newVal

        this.webcam.extra_data = extraData
    }

    get nozzleCrosshairColor() {
        return this.webcam.extra_data?.nozzleCrosshairColor ?? '#ff0000'
    }

    set nozzleCrosshairColor(newVal: string) {
        const extraData = { ...(this.webcam.extra_data ?? {}) }
        extraData.nozzleCrosshairColor = newVal

        this.webcam.extra_data = extraData
    }

    updateLogoColor(color: string | { hex: string }) {
        if (typeof color === 'object') {
            this.nozzleCrosshairColor = color.hex
            return
        }

        this.nozzleCrosshairColor = color
    }

    get nozzleCrosshairSize() {
        return this.webcam.extra_data?.nozzleCrosshairSize ?? 0.1
    }

    set nozzleCrosshairSize(newVal: number) {
        const extraData = { ...(this.webcam.extra_data ?? {}) }
        extraData.nozzleCrosshairSize = newVal

        this.webcam.extra_data = extraData
    }

    mounted() {
        this.oldWebcamName = this.webcam.name
        this.previewWebcam = this.cloneWebcam(this.webcam)
    }

    beforeDestroy() {
        if (this.previewDebounce) clearTimeout(this.previewDebounce)
    }

    cloneWebcam(webcam: GuiWebcamStateWebcam): GuiWebcamStateWebcam {
        return JSON.parse(JSON.stringify(webcam))
    }

    @Watch('webcam', { deep: true })
    onWebcamChanged() {
        if (this.previewDebounce) clearTimeout(this.previewDebounce)

        this.previewDebounce = setTimeout(() => {
            this.previewWebcam = this.cloneWebcam(this.webcam)
        }, 500)
    }

    existsWebcamName(name: string) {
        name = name.toLowerCase().trim()

        // a new webcam has no uid yet, an edited webcam may keep its own name
        return this.webcams.some(
            (webcam: GuiWebcamStateWebcam) =>
                webcam.name.toLowerCase().trim() === name && (this.type === 'create' || webcam.uid !== this.webcam.uid)
        )
    }

    visibilityChanged(newVal: boolean) {
        this.showPreviewWebcam = newVal
    }

    async submit() {
        try {
            await this.$store.dispatch('gui/webcams/store', {
                webcam: this.webcam,
                oldWebcamName: this.type === 'edit' ? this.oldWebcamName : undefined,
            })
            this.$emit('close')
        } catch (error) {
            window.console.error('[WebcamForm] failed to save webcam', error)
        }
    }

    closeForm() {
        this.$emit('close')
    }
}
</script>

<style scoped>
::v-deep ._transition svg {
    transition: transform 500ms;
}
::v-deep ._rotate-180 svg {
    transform: rotate(180deg);
}

.v-item-group {
    button:hover::before,
    button:focus::before {
        opacity: 0 !important;
    }
    ._menu-button {
        height: 40px;
        width: 62px;
        border: 1px solid rgba(255, 255, 255, 0.25) !important;
    }
    ._menu-button:hover {
        border-color: rgba(255, 255, 255, 1) !important;
    }
    ._menu-button:focus {
        border: 2px solid var(--color-primary) !important;
    }
}

._webcam-settings-name-field ::v-deep .v-text-field__details {
    margin-bottom: -12px !important;
}
</style>
