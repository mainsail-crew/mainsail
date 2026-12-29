<template>
    <responsive :breakpoints="breakpoints">
        <template #default="{ el }">
            <v-container class="pa-0">
                <v-row>
                    <v-col class="v-subheader text--secondary pr-0">
                        <v-icon small class="mr-2">{{ mdiLayersOutline }}</v-icon>
                        <span>{{ $t('Panels.ZoffsetPanel.Headline') }}: {{ zOffset }}</span>
                    </v-col>
                    <v-col class="v-subheader justify-end pl-0">
                        <div class="d-flex align-center">
                            <v-btn
                                v-if="z_gcode_offset !== 0"
                                :loading="loadingClearZOffset"
                                text
                                small
                                plain
                                class="px-2 mr-1"
                                @click="clearZOffset()">
                                <v-icon small>{{ mdiBroom }}</v-icon>
                                <span v-if="!el.is.xsmall" class="ml-1">{{ $t('Panels.ZoffsetPanel.Clear') }}</span>
                            </v-btn>
                            <v-btn
                                v-if="showSaveButton"
                                color="primary"
                                text
                                small
                                plain
                                class="px-2"
                                @click="saveZOffset">
                                <v-icon small>{{ mdiContentSave }}</v-icon>
                                <span v-if="!el.is.xsmall" class="ml-1">{{ $t('Buttons.Save') }}</span>
                            </v-btn>
                        </div>
                    </v-col>
                </v-row>
                <v-row dense>
                    <v-col :class="!el.is.medium ? 'order-1 col-6' : 'col-12'">
                        <div class="d-flex align-center">
                            <v-item-group class="_btn-group">
                                <v-btn
                                    v-for="(offset, index) in offsetsZ"
                                    :key="`offsetsUp-${index}`"
                                    small
                                    class="_btn-qs flex-grow-1 px-1"
                                    @click="sendBabyStepUp(offset)">
                                    <v-icon v-if="index === 0 && !el.is.xsmall" left small class="mr-1 ml-n1">
                                        {{ mdiArrowExpandUp }}
                                    </v-icon>
                                    <span>&plus;{{ offset }}</span>
                                </v-btn>
                            </v-item-group>
                        </div>
                    </v-col>
                    <v-col :class="!el.is.medium ? 'order-0 col-6' : 'col-12'">
                        <v-item-group v-if="!el.is.medium" class="_btn-group">
                            <v-btn
                                v-for="(offset, index) in offsetsZ.slice().reverse()"
                                :key="`offsetsDown-${index}`"
                                small
                                class="_btn-qs flex-grow-1 px-1"
                                @click="sendBabyStepDown(offset)">
                                <span>&minus;{{ offset }}</span>
                                <v-icon
                                    v-if="index === offsetsZ.length - 1 && !el.is.xsmall"
                                    left
                                    small
                                    class="mr-n1 ml-1">
                                    {{ mdiArrowCollapseDown }}
                                </v-icon>
                            </v-btn>
                        </v-item-group>
                        <v-item-group v-else class="_btn-group">
                            <v-btn
                                v-for="(offset, index) in offsetsZ"
                                :key="`offsetsDown-${index}`"
                                small
                                class="_btn-qs flex-grow-1 px-1"
                                @click="sendBabyStepDown(offset)">
                                <v-icon v-if="index === 0 && !el.is.xsmall" left small class="mr-1 ml-n1">
                                    {{ mdiArrowCollapseDown }}
                                </v-icon>
                                <span>&minus;{{ offset }}</span>
                            </v-btn>
                        </v-item-group>
                    </v-col>
                </v-row>
            </v-container>
            <v-dialog v-model="saveOffsetDialog" max-width="290">
                <panel
                    :title="$t('Panels.ZoffsetPanel.SaveInfoHeadline')"
                    :icon="mdiInformation"
                    card-class="zoffset-saveinfo-dialog"
                    :margin-bottom="false">
                    <v-card-text class="mt-3">
                        {{
                            printerIsPrinting
                                ? $t('Panels.ZoffsetPanel.SaveInfoDescriptionPrint')
                                : $t('Panels.ZoffsetPanel.SaveInfoDescription')
                        }}
                    </v-card-text>
                    <v-card-actions>
                        <v-spacer />
                        <v-btn v-if="printerIsPrinting" text @click="saveOffsetDialog = false">
                            {{ $t('Panels.ZoffsetPanel.Ok') }}
                        </v-btn>
                        <template v-else>
                            <v-btn color="primary" text @click="saveConfig">
                                {{ $t('Panels.ZoffsetPanel.SaveConfig') }}
                            </v-btn>
                            <v-btn text @click="saveOffsetDialog = false">
                                {{ $t('Panels.ZoffsetPanel.Later') }}
                            </v-btn>
                        </template>
                    </v-card-actions>
                </panel>
            </v-dialog>
        </template>
    </responsive>
</template>

<script lang="ts">
import { Component, Mixins } from 'vue-property-decorator'
import BaseMixin from '@/components/mixins/base'
import type { ResponsiveBreakpoints } from '@/components/mixins/responsive'
import Panel from '@/components/ui/Panel.vue'
import Responsive from '@/components/ui/Responsive.vue'

import {
    mdiBroom,
    mdiContentSave,
    mdiArrowCollapseDown,
    mdiInformation,
    mdiArrowExpandUp,
    mdiLayersOutline,
} from '@mdi/js'
import ZoffsetMixin from '@/components/mixins/zoffset'
import type { GuiState } from '@/store/gui/types'
@Component({
    components: { Panel, Responsive },
})
export default class ZoffsetControl extends Mixins(BaseMixin, ZoffsetMixin) {
    mdiBroom = mdiBroom
    mdiContentSave = mdiContentSave
    mdiArrowCollapseDown = mdiArrowCollapseDown
    mdiInformation = mdiInformation
    mdiArrowExpandUp = mdiArrowExpandUp
    mdiLayersOutline = mdiLayersOutline

    breakpoints: ResponsiveBreakpoints = {
        xsmall: (el) => el.width <= 285,
        medium: (el) => el.width <= 510,
    }

    saveOffsetDialog = false
    loadingClearZOffset = false

    get offsetsZ(): number[] {
        const offsets: number[] = this.$store.state.gui.control.offsetsZ ?? []

        return [...offsets].sort((a, b) => a - b)
    }

    get homed_axis(): string {
        return this.$store.state.printer.toolhead?.homed_axes ?? ''
    }

    get offsetZSaveOption(): GuiState['control']['offsetZSaveOption'] {
        return this.$store.state.gui.control.offsetZSaveOption ?? null
    }

    sendBabyStepDown(offset: number): void {
        const gcode = `SET_GCODE_OFFSET Z_ADJUST=-${offset} ${this.homed_axis === 'xyz' ? 'MOVE=1' : ''}`
        this.$store.dispatch('printer/sendGcode', gcode)
    }

    sendBabyStepUp(offset: number): void {
        const gcode = `SET_GCODE_OFFSET Z_ADJUST=+${offset} ${this.homed_axis === 'xyz' ? 'MOVE=1' : ''}`
        this.$store.dispatch('printer/sendGcode', gcode)
    }

    async clearZOffset(): Promise<void> {
        const gcode = 'SET_GCODE_OFFSET Z=0' + (this.homed_axis === 'xyz' ? ' MOVE=1' : '')

        this.loadingClearZOffset = true
        await this.$store.dispatch('printer/sendGcode', gcode)
        this.loadingClearZOffset = false
    }

    saveZOffset(): void {
        let gcode = this.offsetZSaveOption
        if (gcode === null) gcode = this.autoSaveZOffsetOption

        this.$store.dispatch('printer/sendGcode', gcode)
        this.saveOffsetDialog = true
    }

    async saveConfig(): Promise<void> {
        this.saveOffsetDialog = false

        // the loading state is global, because it is shown at the save config button in the topbar
        await this.$store.dispatch('socket/addLoading', 'topbarSaveConfig')
        await this.$store.dispatch('printer/sendGcode', 'SAVE_CONFIG')
        await this.$store.dispatch('socket/removeLoading', 'topbarSaveConfig')
    }
}
</script>

<style scoped>
.v-btn-toggle {
    width: 100%;
}

._btn-group {
    border-radius: 4px;
    display: inline-flex;
    flex-wrap: nowrap;
    max-width: 100%;
    min-width: 100%;
    width: 100%;

    .v-btn {
        border-radius: 0;
        border-color: rgba(255, 255, 255, 0.12);
        border-style: solid;
        border-width: thin;
        box-shadow: none;
        height: 28px;
        opacity: 0.8;
        min-width: auto !important;
    }

    .v-btn:first-child {
        border-top-left-radius: inherit;
        border-bottom-left-radius: inherit;
    }

    .v-btn:last-child {
        border-top-right-radius: inherit;
        border-bottom-right-radius: inherit;
    }

    .v-btn:not(:first-child) {
        border-left-width: 0;
    }
}

html.theme--light ._btn-group .v-btn {
    border-color: rgba(0, 0, 0, 0.12);
}

._btn-qs {
    font-size: 0.8rem !important;
    font-weight: 400;
    max-height: 28px;
}
</style>
