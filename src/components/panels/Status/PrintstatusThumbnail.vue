<template>
    <div v-if="current_filename" ref="wrapper" class="statusPanel-printstatus-thumbnail">
        <v-img
            v-if="boolBigThumbnail"
            ref="bigThumbnail"
            :src="thumbnailBig"
            tabindex="-1"
            class="d-flex align-end statusPanel-big-thumbnail"
            height="200"
            :style="thumbnailStyle"
            @focus="focus = true"
            @blur="focus = false">
            <v-card-title class="white--text py-2 px-2" :style="styleThumbnailOverlay">
                <v-row>
                    <v-col>
                        <span class="subtitle-2 text-truncate px-0 text--disabled d-block">
                            <v-icon small class="mr-2">{{ mdiFileOutline }}</v-icon>
                            {{ current_filename }}
                        </span>
                    </v-col>
                </v-row>
            </v-card-title>
        </v-img>
        <template v-else>
            <v-container>
                <v-row>
                    <v-col
                        :class="thumbnailSmall ? 'py-3' : 'py-2'"
                        :style="thumbnailSmall ? 'width: calc(100% - 40px);' : ''">
                        <span class="subtitle-2 text-truncate d-block px-0 text--disabled">
                            <v-icon small class="mr-2">{{ mdiFileOutline }}</v-icon>
                            {{ current_filename }}
                        </span>
                    </v-col>
                    <v-col v-if="thumbnailSmall" class="pa-2 pl-0 col-auto">
                        <template v-if="thumbnailSmall && thumbnailBig">
                            <v-tooltip top content-class="tooltip__content-opacity1">
                                <template #activator="{ on, attrs }">
                                    <vue-load-image class="d-flex">
                                        <img
                                            slot="image"
                                            :src="thumbnailSmall"
                                            width="32"
                                            height="32"
                                            :alt="current_filename"
                                            v-bind="attrs"
                                            v-on="on" />
                                        <div slot="preloader">
                                            <v-progress-circular indeterminate color="primary" />
                                        </div>
                                        <div slot="error">
                                            <v-icon>{{ mdiFile }}</v-icon>
                                        </div>
                                    </vue-load-image>
                                </template>
                                <span><img :src="thumbnailBig" width="250" :alt="current_filename" /></span>
                            </v-tooltip>
                        </template>
                        <template v-else-if="thumbnailSmall">
                            <vue-load-image>
                                <img
                                    slot="image"
                                    :src="thumbnailSmall"
                                    width="32"
                                    height="32"
                                    :alt="current_filename" />
                                <div slot="preloader">
                                    <v-progress-circular indeterminate color="primary" />
                                </div>
                                <div slot="error">
                                    <v-icon>{{ mdiFile }}</v-icon>
                                </div>
                            </vue-load-image>
                        </template>
                    </v-col>
                </v-row>
            </v-container>
        </template>
    </div>
</template>

<script lang="ts">
import Component from 'vue-class-component'
import { Mixins, Ref, Watch } from 'vue-property-decorator'
import BaseMixin from '@/components/mixins/base'
import { defaultBigThumbnailBackground, thumbnailBigMin, thumbnailSmallMax, thumbnailSmallMin } from '@/store/variables'
import { mdiFileOutline, mdiFile } from '@mdi/js'
import { Debounce } from 'vue-debounce-decorator'
import { escapePath } from '@/plugins/helpers'
import type { GcodeMetadata, GcodeThumbnail } from '@/types/moonraker/FileManagerRPC'
import Vue from 'vue'

@Component({})
export default class StatusPanelPrintstatusThumbnail extends Mixins(BaseMixin) {
    mdiFileOutline = mdiFileOutline
    mdiFile = mdiFile

    focus = false
    thumbnailFactor = 0
    resizeObserver: ResizeObserver | null = null

    @Ref() readonly wrapper!: HTMLDivElement
    @Ref() readonly bigThumbnail!: Vue

    get current_filename() {
        return this.$store.state.printer.print_stats?.filename ?? ''
    }

    get current_file(): GcodeMetadata | null {
        return this.$store.state.printer.current_file ?? null
    }

    get thumbnails(): GcodeThumbnail[] {
        return this.current_file?.thumbnails ?? []
    }

    get bigThumbnailObject(): GcodeThumbnail | null {
        return this.thumbnails.find((thumb) => thumb.width >= thumbnailBigMin) ?? null
    }

    get smallThumbnailObject(): GcodeThumbnail | null {
        return (
            this.thumbnails.find(
                (thumb) =>
                    thumb.width >= thumbnailSmallMin &&
                    thumb.width <= thumbnailSmallMax &&
                    thumb.height >= thumbnailSmallMin &&
                    thumb.height <= thumbnailSmallMax
            ) ?? null
        )
    }

    get thumbnailBig(): string {
        return this.thumbnailUrl(this.bigThumbnailObject)
    }

    get thumbnailBigHeight(): number {
        return this.bigThumbnailObject?.height ?? 200
    }

    get thumbnailBigWidth(): number {
        return this.bigThumbnailObject?.width ?? 300
    }

    get thumbnailSmall(): string {
        return this.thumbnailUrl(this.smallThumbnailObject)
    }

    /** URL of a thumbnail, its path is relative to the directory of the gcode file */
    thumbnailUrl(thumbnail: GcodeThumbnail | null): string {
        if (!thumbnail?.relative_path || !this.current_file) return ''

        const filename = this.current_file.filename
        const directory = filename.substring(0, filename.lastIndexOf('/') + 1)
        const path = escapePath(directory + thumbnail.relative_path)

        return `${this.apiUrl}/server/files/gcodes/${path}?timestamp=${this.current_file.modified}`
    }

    get boolBigThumbnail() {
        const setting = this.$store.state.gui.uiSettings.boolBigThumbnail ?? true

        return this.current_filename && setting && this.thumbnailBig
    }

    get bigThumbnailBackground() {
        return this.$store.state.gui.uiSettings.bigThumbnailBackground ?? defaultBigThumbnailBackground
    }

    get thumbnailStyle() {
        const output: { height: string; backgroundColor?: string } = {
            height: '200px',
        }

        if (!this.printstatusThumbnailZoom) {
            output.height = '100%'
        } else if (this.focus && this.thumbnailBlurHeight > 0) {
            output.height = `${this.thumbnailBlurHeight}px`
        }

        if (defaultBigThumbnailBackground.toLowerCase() !== this.bigThumbnailBackground.toLowerCase()) {
            output.backgroundColor = this.bigThumbnailBackground

            return output
        }

        return output
    }

    get styleThumbnailOverlay() {
        const style = {
            backgroundColor: 'rgba(0, 0, 0, 0.3)',
            backdropFilter: 'blur(3px)',
        }

        if (!this.$vuetify.theme.dark) {
            style.backgroundColor = 'rgba(255, 255, 255, 0.3)'
        }

        return style
    }

    get thumbnailBlurHeight(): number {
        if (this.thumbnailFactor === 0) return 0

        return Math.round(this.thumbnailBigHeight * this.thumbnailFactor)
    }

    get printstatusThumbnailZoom() {
        return this.$store.state.gui.uiSettings.printstatusThumbnailZoom ?? true
    }

    mounted() {
        this.setupResizeObserver()
    }

    beforeDestroy() {
        this.resizeObserver?.disconnect()
    }

    calcThumbnailFactor() {
        const thumbnailClientWidth = this.bigThumbnail?.$el.clientWidth ?? 0
        if (!thumbnailClientWidth || !this.thumbnailBigWidth) this.thumbnailFactor = 0

        return (this.thumbnailFactor = thumbnailClientWidth / this.thumbnailBigWidth)
    }

    setupResizeObserver() {
        this.resizeObserver?.disconnect()

        if (!this.wrapper) return

        this.resizeObserver = new ResizeObserver(() => this.handleResize())
        this.resizeObserver.observe(this.wrapper)
    }

    @Debounce(200)
    handleResize() {
        this.$nextTick(() => {
            this.calcThumbnailFactor()
        })
    }

    @Watch('current_filename')
    onCurrentFilenameChanged() {
        this.$nextTick(() => this.calcThumbnailFactor())
    }
}
</script>

<style scoped>
.statusPanel-big-thumbnail {
    transition: height 0.25s ease-out;
}

.statusPanel-printstatus-thumbnail {
    position: relative;
}

.statusPanel-thumbnail-overlay {
    background-color: rgba(0, 0, 0, 0.3);
    backdrop-filter: blur(3px);
}
</style>
