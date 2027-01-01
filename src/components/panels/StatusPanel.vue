<template>
    <div>
        <min-settings-panel />
        <klippy-state-panel />
        <panel
            v-if="klipperReadyForGui"
            :icon="mdiInformation"
            :title="printerStateOutput"
            :collapsible="true"
            card-class="status-panel">
            <template #icon>
                <v-progress-circular
                    v-if="['paused', 'printing'].includes(printer_state)"
                    :rotate="-90"
                    :size="30"
                    :width="5"
                    :value="printPercent"
                    color="primary"
                    class="mr-3" />
            </template>
            <template #buttons>
                <v-btn
                    v-for="button in filteredToolbarButtons"
                    :key="button.key"
                    :color="button.color"
                    :loading="button.loading"
                    :aria-label="button.text"
                    icon
                    tile
                    @click="button.click">
                    <v-tooltip top>
                        <template #activator="{ on, attrs }">
                            <v-icon v-bind="attrs" v-on="on">{{ button.icon }}</v-icon>
                        </template>
                        <span>{{ button.text }}</span>
                    </v-tooltip>
                </v-btn>
                <v-menu v-if="multiFunctionButton" left offset-y :close-on-content-click="false" class="pa-0">
                    <template #activator="{ on, attrs }">
                        <v-btn icon tile v-bind="attrs" v-on="on">
                            <v-icon>{{ mdiDotsVertical }}</v-icon>
                        </v-btn>
                    </template>
                    <v-list dense>
                        <v-list-item
                            v-for="(entry, index) in multiFunctionMenuButtonsFiltered"
                            :key="'multiFunction_' + index">
                            <v-btn small style="width: 100%" @click="entry.click()">
                                <v-icon left small>{{ entry.icon }}</v-icon>
                                {{ entry.text }}
                            </v-btn>
                        </v-list-item>
                    </v-list>
                </v-menu>
            </template>
            <status-panel-printstatus-thumbnail />
            <status-panel-exclude-object :show-dialog.sync="boolShowObjects" @update:showDialog="updateShowDialog" />
            <status-panel-pause-at-layer-dialog :show-dialog.sync="boolShowPauseAtLayer" />
            <template v-if="print_stats_message">
                <v-container>
                    <v-row>
                        <v-col class="py-2">
                            <span class="subtitle-2 px-0 text--disabled">
                                <v-icon class="mr-2 mt-1 float-left" color="warning" small>
                                    {{ mdiAlertOutline }}
                                </v-icon>
                                {{ print_stats_message }}
                            </span>
                        </v-col>
                    </v-row>
                </v-container>
                <v-divider class="mt-0 mb-0" />
            </template>
            <template v-if="display_message">
                <v-container>
                    <v-row class="flex-nowrap">
                        <v-col class="py-2" style="min-width: 0">
                            <span class="subtitle-2 px-0 text--disabled">
                                <v-icon class="mr-2 mt-1 float-left" small>{{ mdiMessageProcessingOutline }}</v-icon>
                                {{ display_message }}
                            </span>
                        </v-col>
                        <v-col class="col-auto py-2">
                            <v-icon class="text--disabled cursor-pointer" small @click="clearDisplayMessage">
                                {{ mdiCloseCircle }}
                            </v-icon>
                        </v-col>
                    </v-row>
                </v-container>
                <v-divider class="mt-0 mb-0" />
            </template>
            <v-tabs v-model="activeTab" fixed-tabs>
                <v-tab v-if="current_filename" href="#status">
                    <v-icon>{{ mdiSpeedometer }}</v-icon>
                </v-tab>
                <v-tab v-if="displayFilesTab" href="#files">
                    <v-icon>{{ mdiFileDocumentMultipleOutline }}</v-icon>
                </v-tab>
                <v-tab v-if="displayHistoryTab" href="#history">
                    <v-icon>{{ mdiHistory }}</v-icon>
                </v-tab>
                <v-tab href="#jobqueue">
                    <v-badge :color="jobQueueBadgeColor" :content="jobsCount.toString()" :inline="true">
                        <v-icon color="disabled">{{ mdiTrayFull }}</v-icon>
                    </v-badge>
                </v-tab>
            </v-tabs>
            <v-divider class="my-0" />
            <v-tabs-items v-model="activeTab" class="_border-radius">
                <v-tab-item v-if="current_filename" value="status">
                    <status-panel-printstatus />
                </v-tab-item>
                <v-tab-item v-if="displayFilesTab" value="files">
                    <status-panel-gcodefiles />
                </v-tab-item>
                <v-tab-item v-if="displayHistoryTab" value="history">
                    <status-panel-history />
                </v-tab-item>
                <v-tab-item value="jobqueue">
                    <status-panel-jobqueue />
                </v-tab-item>
            </v-tabs-items>
        </panel>
        <confirmation-dialog
            v-model="showCancelJobDialog"
            :icon="mdiStopCircleOutline"
            :title="$t('CancelJobDialog.CancelJob')"
            :text="$t('CancelJobDialog.AreYouSure')"
            :action-button-text="$t('Buttons.Yes')"
            :cancel-button-text="$t('Buttons.No')"
            @action="cancelJob" />
    </div>
</template>

<script lang="ts">
import Component from 'vue-class-component'
import { Mixins, Watch } from 'vue-property-decorator'
import BaseMixin from '@/components/mixins/base'
import MinSettingsPanel from '@/components/panels/MinSettingsPanel.vue'
import KlippyStatePanel from '@/components/panels/KlippyStatePanel.vue'
import StatusPanelPrintstatus from '@/components/panels/Status/Printstatus.vue'
import StatusPanelGcodefiles from '@/components/panels/Status/Gcodefiles.vue'
import StatusPanelHistory from '@/components/panels/Status/History.vue'
import StatusPanelJobqueue from '@/components/panels/Status/Jobqueue.vue'
import StatusPanelExcludeObject from '@/components/panels/Status/ExcludeObject.vue'
import StatusPanelPrintstatusThumbnail from '@/components/panels/Status/PrintstatusThumbnail.vue'
import StatusPanelPauseAtLayerDialog from '@/components/panels/Status/PauseAtLayerDialog.vue'
import Panel from '@/components/ui/Panel.vue'
import {
    mdiAlertOutline,
    mdiBroom,
    mdiCloseCircle,
    mdiDotsVertical,
    mdiFileDocumentMultipleOutline,
    mdiHistory,
    mdiInformation,
    mdiLayersPlus,
    mdiMessageProcessingOutline,
    mdiPause,
    mdiPlay,
    mdiPrinter,
    mdiSelectionRemove,
    mdiSpeedometer,
    mdiStop,
    mdiStopCircleOutline,
    mdiTrayFull,
} from '@mdi/js'
import { PrinterStateMacro } from '@/store/printer/types'
import ConfirmationDialog from '@/components/dialogs/ConfirmationDialog.vue'

@Component({
    components: {
        ConfirmationDialog,
        KlippyStatePanel,
        MinSettingsPanel,
        Panel,
        StatusPanelExcludeObject,
        StatusPanelGcodefiles,
        StatusPanelHistory,
        StatusPanelJobqueue,
        StatusPanelPrintstatus,
        StatusPanelPrintstatusThumbnail,
        StatusPanelPauseAtLayerDialog,
    },
})
export default class StatusPanel extends Mixins(BaseMixin) {
    mdiAlertOutline = mdiAlertOutline
    mdiCloseCircle = mdiCloseCircle
    mdiDotsVertical = mdiDotsVertical
    mdiFileDocumentMultipleOutline = mdiFileDocumentMultipleOutline
    mdiInformation = mdiInformation
    mdiHistory = mdiHistory
    mdiMessageProcessingOutline = mdiMessageProcessingOutline
    mdiSpeedometer = mdiSpeedometer
    mdiStopCircleOutline = mdiStopCircleOutline
    mdiTrayFull = mdiTrayFull

    showCancelJobDialog = false
    boolShowObjects = false
    boolShowPauseAtLayer = false

    activeTab = 'files'
    lastFilename = ''
    loadingClearJob = false

    get jobsCount(): number {
        return this.$store.getters['server/jobQueue/jobsCount']
    }

    get jobQueueBadgeColor() {
        return this.jobsCount > 0 ? 'primary darken-2' : 'grey darken-2'
    }

    get current_filename() {
        return this.$store.state.printer.print_stats?.filename ?? ''
    }

    get current_file() {
        return this.$store.state.printer.current_file ?? {}
    }

    get printPercent() {
        return Math.floor(this.$store.getters['printer/printPercent'] * 100)
    }

    get printerStateOutput() {
        if (this.printer_state !== '') {
            const idle_timeout_state = this.$store.state.printer.idle_timeout?.state

            if (this.printer_state === 'standby' && idle_timeout_state === 'Printing') return 'Busy'

            if (this.printer_state !== '' && ['paused', 'printing'].includes(this.printer_state)) {
                return (
                    this.printPercent + '% ' + this.printer_state.charAt(0).toUpperCase() + this.printer_state.slice(1)
                )
            }

            return this.printer_state.charAt(0).toUpperCase() + this.printer_state.slice(1)
        }

        return this.$t('Panels.StatusPanel.Unknown')
    }

    get toolbarButtons() {
        // The loading states of the print actions are global, because the requests can take longer than this panel
        // exists, e.g. if the user leaves the dashboard while the RESUME macro heats the nozzle.
        return [
            {
                text: this.$t('Panels.StatusPanel.PausePrint'),
                color: 'warning',
                icon: mdiPause,
                key: 'statusPrintPause',
                loading: this.loadings.includes('statusPrintPause'),
                status: () => ['printing'].includes(this.printer_state),
                click: this.btnPauseJob,
            },
            {
                text: this.$t('Panels.StatusPanel.ResumePrint'),
                color: 'success',
                icon: mdiPlay,
                key: 'statusPrintResume',
                loading: this.loadings.includes('statusPrintResume'),
                status: () => ['paused'].includes(this.printer_state),
                click: this.btnResumeJob,
            },
            {
                text: this.$t('Panels.StatusPanel.CancelPrint'),
                color: 'error',
                icon: mdiStop,
                key: 'statusPrintCancel',
                loading: this.loadings.includes('statusPrintCancel'),
                status: () => {
                    if (this.$store.state.gui.uiSettings.displayCancelPrint)
                        return ['paused', 'printing'].includes(this.printer_state)

                    return ['paused'].includes(this.printer_state)
                },
                click: this.btnCancelJob,
            },
            {
                text: this.$t('Panels.StatusPanel.ExcludeObject.ExcludeObject'),
                color: 'warning',
                icon: mdiSelectionRemove,
                key: 'excludeObjectButton',
                status: () => {
                    if (this.multiFunctionButton || this.printing_objects.length < 2) return false

                    return ['paused', 'printing'].includes(this.printer_state)
                },
                click: this.btnExcludeObject,
            },
            {
                text: this.$t('Panels.StatusPanel.PauseAtLayer.PauseAtLayer'),
                color: 'warning',
                icon: mdiLayersPlus,
                key: 'pauseAtLayer',
                status: () => {
                    if (this.multiFunctionButton || !this.displayPauseAtLayerButton) return false

                    return ['paused', 'printing'].includes(this.printer_state)
                },
                click: this.btnPauseAtLayer,
            },
            {
                text: this.$t('Panels.StatusPanel.ClearPrintStats'),
                color: 'primary',
                icon: mdiBroom,
                key: 'statusPrintClear',
                loading: this.loadingClearJob,
                status: () => ['error', 'complete', 'cancelled'].includes(this.printer_state),
                click: this.btnClearJob,
            },
            {
                text: this.$t('Panels.StatusPanel.ReprintJob'),
                color: 'primary',
                icon: mdiPrinter,
                key: 'statusPrintReprint',
                loading: this.loadings.includes('statusPrintReprint'),
                status: () => ['error', 'complete', 'cancelled'].includes(this.printer_state),
                click: this.btnReprintJob,
            },
        ]
    }

    get filteredToolbarButtons() {
        return this.toolbarButtons.filter((button) => button.status())
    }

    get printing_objects() {
        return this.$store.state.printer.exclude_object?.objects ?? []
    }

    get display_message() {
        return this.$store.state.printer.display_status?.message ?? null
    }

    get print_stats_message() {
        return this.$store.state.printer.print_stats?.message ?? null
    }

    get layer_count() {
        return this.$store.state.printer.print_stats?.info?.total_layer ?? null
    }

    get multiFunctionMenuButtons() {
        return [
            {
                text: this.$t('Panels.StatusPanel.ExcludeObject.ExcludeObject'),
                icon: mdiSelectionRemove,
                status: () => this.printing_objects.length > 1,
                disabled: () => ['paused', 'printing'].includes(this.printer_state),
                click: this.btnExcludeObject,
            },
            {
                text: this.$t('Panels.StatusPanel.PauseAtLayer.PauseAtLayer'),
                icon: mdiLayersPlus,
                status: () => this.displayPauseAtLayerButton,
                disabled: () => ['paused', 'printing'].includes(this.printer_state),
                click: this.btnPauseAtLayer,
            },
        ]
    }

    get multiFunctionMenuButtonsFiltered() {
        return this.multiFunctionMenuButtons.filter((button) => button.status())
    }

    get multiFunctionButton() {
        if (!['paused', 'printing'].includes(this.printer_state)) return false

        return this.multiFunctionMenuButtonsFiltered.length > 1
    }

    get macros() {
        return this.$store.getters['printer/macros'] ?? []
    }

    get existsSetPauseAtLayer() {
        return this.macros.findIndex((macro: PrinterStateMacro) => macro.name === 'SET_PAUSE_AT_LAYER') !== -1
    }

    get existsSetPauseNextLayer() {
        return this.macros.findIndex((macro: PrinterStateMacro) => macro.name === 'SET_PAUSE_NEXT_LAYER') !== -1
    }

    get displayPauseAtLayerButton() {
        return this.layer_count !== null && (this.existsSetPauseAtLayer || this.existsSetPauseNextLayer)
    }

    get displayFilesTab() {
        const count = this.$store.state.gui.uiSettings.dashboardFilesLimit ?? 5

        return count > 0
    }

    get displayHistoryTab() {
        const count = this.$store.state.gui.uiSettings.dashboardHistoryLimit ?? 5

        return count > 0
    }

    mounted() {
        if (this.current_filename !== '') this.activeTab = 'status'
        if (!this.displayFilesTab) this.activeTab = 'history'
        if (!this.displayHistoryTab) this.activeTab = 'jobqueue'
    }

    @Watch('current_filename')
    current_filenameChanged(newVal: string) {
        if (newVal === '') this.activeTab = 'files'
        else if (this.lastFilename !== newVal) this.activeTab = 'status'

        this.lastFilename = newVal
    }

    clearDisplayMessage() {
        this.$store.dispatch('printer/sendGcode', 'M117')
    }

    updateShowDialog(newVal: boolean) {
        this.boolShowObjects = newVal
    }

    async btnPauseJob() {
        try {
            await this.$socket.request('printer.print.pause', undefined, { loading: 'statusPrintPause' })
        } catch (e) {
            window.console.error('[StatusPanel] Failed to pause the print', e)
        }
    }

    async btnResumeJob() {
        try {
            await this.$socket.request('printer.print.resume', undefined, { loading: 'statusPrintResume' })
        } catch (e) {
            window.console.error('[StatusPanel] Failed to resume the print', e)
        }
    }

    btnExcludeObject() {
        this.boolShowObjects = true
    }

    btnPauseAtLayer() {
        this.boolShowPauseAtLayer = true
    }

    btnCancelJob() {
        const confirmOnCancelJob = this.$store.state.gui.uiSettings.confirmOnCancelJob
        if (confirmOnCancelJob) {
            this.showCancelJobDialog = true
            return
        }

        this.cancelJob()
    }

    async cancelJob() {
        try {
            await this.$socket.request('printer.print.cancel', undefined, { loading: 'statusPrintCancel' })
        } catch (e) {
            window.console.error('[StatusPanel] Failed to cancel the print', e)
        }
    }

    async btnClearJob() {
        this.loadingClearJob = true

        try {
            await this.$store.dispatch('printer/sendGcode', 'SDCARD_RESET_FILE')
        } finally {
            this.loadingClearJob = false
        }
    }

    async btnReprintJob() {
        try {
            await this.$socket.request(
                'printer.print.start',
                { filename: this.current_filename },
                { loading: 'statusPrintReprint' }
            )
        } catch (e) {
            window.console.error('[StatusPanel] Failed to reprint the job', e)
        }
    }
}
</script>

<style scoped>
._border-radius {
    border-bottom-left-radius: inherit;
    border-bottom-right-radius: inherit;
}

.theme--dark.v-tabs > .v-tabs-bar .v-tab:not(.v-tab--active) > .v-badge > .v-icon {
    color: rgba(255, 255, 255, 0.6);
}
</style>
