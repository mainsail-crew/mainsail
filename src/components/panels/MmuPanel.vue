<template>
    <panel v-if="showPanel" :icon="mdiMulticast" :title="title" :collapsible="true" card-class="mmu-panel">
        <template #buttons>
            <v-menu left offset-y :close-on-content-click="false">
                <template #activator="{ on, attrs }">
                    <v-btn icon tile v-bind="attrs" v-on="on">
                        <v-icon>{{ mdiDotsVertical }}</v-icon>
                    </v-btn>
                </template>
                <v-list dense>
                    <v-list-item :disabled="!enabled" :class="{ 'mmu-disabled': !enabled }">
                        <v-btn small class="w-100" @click="showEditTtgMapDialog = true">
                            {{ $t('Panels.MmuPanel.EditTtgMap') }}
                        </v-btn>
                    </v-list-item>
                    <v-list-item :disabled="!enabled" :class="{ 'mmu-disabled': !enabled }">
                        <v-btn small class="w-100" @click="showEditGateMapDialog = true">
                            {{ $t('Panels.MmuPanel.EditGateMap') }}
                        </v-btn>
                    </v-list-item>
                    <v-list-item :disabled="!enabled" :class="{ 'mmu-disabled': !enabled }">
                        <v-btn small class="w-100" :disabled="!canSend" @click="showRecoverStateDialog = true">
                            {{ $t('Panels.MmuPanel.RecoverState') }}
                        </v-btn>
                    </v-list-item>
                    <v-list-item :disabled="!enabled" :class="{ 'mmu-disabled': !enabled }">
                        <v-btn small class="w-100" :disabled="!canSend" @click="showMaintenanceDialog = true">
                            {{ $t('Panels.MmuPanel.MmuMaintenance') }}
                        </v-btn>
                    </v-list-item>
                    <v-divider class="my-2" />
                    <v-list-item :disabled="!enabled" :class="{ 'mmu-disabled': !enabled }">
                        <v-btn small class="w-100" :loading="loadingStats" @click="printStats">
                            <v-icon left>{{ mdiNoteText }}</v-icon>
                            {{ $t('Panels.MmuPanel.ButtonPrintStats') }}
                        </v-btn>
                    </v-list-item>
                    <v-list-item
                        :disabled="!enabled || mmuSpoolmanSupport === 'off'"
                        :class="{ 'mmu-disabled': !enabled || mmuSpoolmanSupport === 'off' }">
                        <v-btn small class="w-100" :loading="loadingSyncSpoolman" @click="handleSyncSpoolman()">
                            <v-icon left>{{ mdiRefresh }}</v-icon>
                            {{ $t('Panels.MmuPanel.ButtonSyncSpoolman') }}
                        </v-btn>
                    </v-list-item>
                    <v-list-item :disabled="!enabled" :class="{ 'mmu-disabled': !enabled }">
                        <v-btn
                            small
                            class="w-100"
                            :disabled="!canSend"
                            :loading="loadingCheckGates"
                            @click="checkGates">
                            <v-icon left>{{ mdiCheckAll }}</v-icon>
                            {{ $t('Panels.MmuPanel.ButtonCheckAllGates') }}
                        </v-btn>
                    </v-list-item>
                </v-list>
            </v-menu>
            <mmu-panel-settings />
        </template>

        <v-card-text :class="{ 'mmu-disabled': !enabled }">
            <v-row>
                <v-col class="pb-0">
                    <mmu-unit
                        v-for="i in mmuNumUnits"
                        :key="i"
                        :selected-gate="mmuGate"
                        :unit-index="i - 1"
                        :show-details="true"
                        @edit-filament="editFilament"
                        @select-gate="selectGate" />
                    <mmu-unit
                        v-if="showStandaloneBypass"
                        key="bypass"
                        :selected-gate="mmuGate"
                        :unit-index="-1"
                        :show-details="false"
                        :show-footer="false"
                        @select-gate="selectGate" />
                </v-col>
            </v-row>
            <v-row>
                <v-col :cols="col1Size">
                    <div class="mmu-toolchange text--disabled text-center">{{ toolchangeText }}</div>
                    <div class="mmu-filament-fade">
                        <transition name="mmu-filament-fade">
                            <mmu-filament-status :key="mmuGate" />
                        </transition>
                    </div>
                    <div v-if="showClogDetection" class="text-center">
                        <mmu-clog-meter v-if="hasMmuEncoder" width="40%" />
                        <mmu-flowguard-meter v-if="hasSyncFeedback" width="40%" />
                        <div class="text--disabled body-1">{{ $t('Panels.MmuPanel.ClogTangleDetection') }}</div>
                    </div>
                </v-col>
                <v-col :cols="12 - col1Size">
                    <template v-if="showDetails">
                        <mmu-gate-summary :gate-index="mmuGate" />
                        <v-divider />
                    </template>
                    <mmu-controls />
                    <template v-if="showTtgMap">
                        <v-divider />
                        <div class="d-flex flex-column align-center">
                            <mmu-ttg-map
                                width="75%"
                                :selected-tool="mmuTool"
                                :selected-gate="mmuGate"
                                @click="showEditTtgMapDialog = true" />
                        </div>
                        <div class="text--disabled text-center body-1">{{ $t('Panels.MmuPanel.ToolMapping') }}</div>
                    </template>
                </v-col>
            </v-row>
        </v-card-text>
        <template v-if="reasonForPause">
            <v-divider />
            <v-card-text class="pt-3">
                <v-row>
                    <v-col cols="auto" class="d-flex justify-center pr-0">
                        <v-icon color="error">{{ mdiInformationOutline }}</v-icon>
                    </v-col>
                    <v-col>
                        <div class="text--secondary body-1">
                            <strong>{{ $t('Panels.MmuPanel.LastError') }}</strong>
                        </div>
                        <div class="text--disabled body-2">{{ reasonForPause }}</div>
                    </v-col>
                </v-row>
            </v-card-text>
        </template>
        <mmu-edit-gate-map-dialog
            v-model="showEditGateMapDialog"
            :initial-gate="initialEditGate"
            @close="initialEditGate = null" />
        <mmu-edit-ttg-map-dialog v-model="showEditTtgMapDialog" :file="fileForTtgMap" />
        <mmu-recover-state-dialog v-model="showRecoverStateDialog" />
        <mmu-maintenance-dialog v-model="showMaintenanceDialog" />
    </panel>
</template>

<script lang="ts">
import { Component, Mixins } from 'vue-property-decorator'
import BaseMixin from '@/components/mixins/base'
import MmuMixin, { TOOL_GATE_BYPASS, TOOL_GATE_UNKNOWN } from '@/components/mixins/mmu'
import { mdiMulticast, mdiDotsVertical, mdiCheckAll, mdiNoteText, mdiInformationOutline, mdiRefresh } from '@mdi/js'
import Panel from '@/components/ui/Panel.vue'
import MmuPanelSettings from '@/components/panels/Mmu/MmuPanelSettings.vue'
import MmuFilamentStatus from '@/components/panels/Mmu/MmuFilamentStatus.vue'
import MmuClogMeter from '@/components/panels/Mmu/MmuClogMeter.vue'
import MmuGateSummary from '@/components/panels/Mmu/MmuGateSummary.vue'
import MmuControls from '@/components/panels/Mmu/MmuControls.vue'
import MmuTtgMap from '@/components/panels/Mmu/MmuTtgMap.vue'

@Component({
    components: {
        Panel,
        MmuPanelSettings,
        MmuFilamentStatus,
        MmuClogMeter,
        MmuGateSummary,
        MmuControls,
        MmuTtgMap,
    },
})
export default class MmuPanel extends Mixins(BaseMixin, MmuMixin) {
    mdiMulticast = mdiMulticast
    mdiDotsVertical = mdiDotsVertical
    mdiCheckAll = mdiCheckAll
    mdiNoteText = mdiNoteText
    mdiInformationOutline = mdiInformationOutline
    mdiRefresh = mdiRefresh

    showRecoverStateDialog = false
    showEditTtgMapDialog = false
    showEditGateMapDialog = false
    showMaintenanceDialog = false
    loadingStats = false
    loadingSyncSpoolman = false
    loadingCheckGates = false
    initialEditGate: number | null = null

    get showPanel() {
        if (!this.klipperReadyForGui) return false

        return 'mmu' in this.$store.state.printer
    }

    get enabled(): boolean {
        return this.mmu?.enabled ?? false
    }

    get title() {
        let headline = this.$t('Panels.MmuPanel.Headline').toString()
        if (!this.enabled) {
            const disabledText = this.$t('Panels.MmuPanel.Disabled').toString()

            headline += ` (${disabledText})`
        }

        return headline
    }

    get largeFilamentStatus() {
        return this.$store.state.gui.view.mmu?.largeFilamentStatus ?? false
    }

    get col1Size() {
        return this.largeFilamentStatus ? 6 : 5
    }

    editFilament(gateIndex: number) {
        this.initialEditGate = gateIndex
        this.showEditGateMapDialog = true
    }

    selectGate(gateIndex: number) {
        if (gateIndex === TOOL_GATE_BYPASS) {
            this.doSend('MMU_SELECT BYPASS=1')
            return
        }

        this.doSend(`MMU_SELECT GATE=${gateIndex}`)
    }

    get showStandaloneBypass() {
        for (let i = 0; i < this.mmuNumUnits; i++) {
            if (this.getMmuMachineUnit(i)?.has_bypass) return false
        }
        return true
    }

    get showClogDetection() {
        return (this.hasMmuEncoder || this.hasSyncFeedback) && this.$store.state.gui.view.mmu.showClogDetection
    }

    get showTtgMap() {
        return this.$store.state.gui.view.mmu.showTtgMap ?? true
    }

    get showDetails() {
        return this.$store.state.gui.view.mmu.showDetails ?? true
    }

    get toolchangeText() {
        if (this.nextTool === TOOL_GATE_UNKNOWN) return ''

        const label = (t: number) => (t === TOOL_GATE_BYPASS ? 'Bypass' : `T${t}`)
        const parts: string[] = ['Changing tool']
        if (this.lastTool !== TOOL_GATE_UNKNOWN) {
            parts.push('from', label(this.lastTool))
        }
        parts.push('to', label(this.nextTool))
        return parts.join(' ')
    }

    get lastTool() {
        return this.mmu?.last_tool ?? TOOL_GATE_UNKNOWN
    }

    get nextTool() {
        return this.mmu?.next_tool ?? TOOL_GATE_UNKNOWN
    }

    get reasonForPause() {
        return this.mmu?.reason_for_pause ?? null
    }

    get fileForTtgMap() {
        if (!this.printerIsPrinting) return null

        return this.$store.state.printer.current_file ?? null
    }

    async printStats() {
        this.loadingStats = true
        await this.doSend('MMU_STATS SHOWCOUNTS=1')
        this.loadingStats = false
    }

    async handleSyncSpoolman() {
        this.loadingSyncSpoolman = true
        await this.doSend('MMU_SPOOLMAN REFRESH=1 QUIET=1')
        this.loadingSyncSpoolman = false
    }

    async checkGates() {
        this.loadingCheckGates = true
        await this.doSend('MMU_CHECK_GATES')
        this.loadingCheckGates = false
    }
}
</script>

<style scoped>
.mmu-disabled {
    pointer-events: none !important;
    opacity: 0.5 !important;
}

.mmu-toolchange {
    font-size: 0.8em;
    min-height: 1em;
    line-height: 1em;
}

.mmu-filament-fade {
    position: relative;
}

.mmu-filament-fade-enter-active,
.mmu-filament-fade-leave-active {
    transition: opacity 0.3s ease;
}

.mmu-filament-fade-enter,
.mmu-filament-fade-leave-to {
    opacity: 0;
}

/* the view of the last gate lies over the new one while the two cross-fade */
.mmu-filament-fade-leave-active {
    position: absolute;
    top: 0;
    left: 0;
    width: 100%;
}
</style>
