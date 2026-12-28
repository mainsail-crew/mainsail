<template>
    <v-menu
        v-model="showContextMenu"
        transition="slide-y-transition"
        :position-x="menuX"
        :position-y="menuY"
        :close-on-content-click="false"
        absolute
        offset-y>
        <v-list dense @mouseleave="closeContextMenu">
            <v-subheader class="d-block text-subtitle-2 text-center mb-0 h-auto pb-2">
                {{ contextMenuHeader }}
            </v-subheader>
            <v-divider class="mb-2" />
            <mmu-unit-gate-menu-item
                v-for="(item, index) in contextMenuItems"
                :key="index"
                :item="item"
                :gate-index="gateIndex"
                @close-context-menu="closeContextMenu" />
        </v-list>
    </v-menu>
</template>

<script lang="ts">
import { Component, Mixins, Prop, VModel } from 'vue-property-decorator'
import BaseMixin from '@/components/mixins/base'
import MmuMixin, {
    TOOL_GATE_BYPASS,
    FILAMENT_POS_LOADED,
    FILAMENT_POS_UNLOADED,
    GATE_EMPTY,
    MmuUnitGateContextMenuItem,
} from '@/components/mixins/mmu'
import type { MmuMachineUnit } from '@/types/klipper/happyHare'
import type { TranslateResult } from 'vue-i18n'
import {
    mdiSwapHorizontal,
    mdiDownloadOutline,
    mdiEject,
    mdiDatabaseEdit,
    mdiDownload,
    mdiUpload,
    mdiCheck,
    mdiNfc,
} from '@mdi/js'
import MmuUnitGateMenuItem from '@/components/panels/Mmu/MmuUnitGateMenuItem.vue'

type MmuGateMenuAction = 'select' | 'preload' | 'load' | 'unload' | 'eject' | 'changeTool' | 'checkGate' | 'scanNfc'

interface MmuGateMenuStatus {
    gate: number
    bypass: boolean
    selected: boolean
    loaded: boolean
    unloaded: boolean
    gateEmpty: boolean
    hasTool: boolean
    canCrossload: boolean
    selectedOnSameUnit: boolean
    hasNfcReader: boolean
    nfcReaderDisabled: boolean
}

interface MmuGateMenuEntry {
    action: MmuGateMenuAction
    command: string
    disabled: boolean
}

const menuEntry = (action: MmuGateMenuAction, command: string, disabled = false): MmuGateMenuEntry => ({
    action,
    command,
    disabled,
})

function mmuGateMenu(status: MmuGateMenuStatus): MmuGateMenuEntry[] {
    const { gate, selected, loaded, unloaded, canCrossload } = status
    const load = menuEntry('load', 'MMU_LOAD', !selected || !unloaded)
    const unload = menuEntry('unload', 'MMU_UNLOAD', !selected || unloaded)

    if (status.bypass) return [menuEntry('select', '', selected || !unloaded), load, unload]

    const entries = [
        menuEntry('select', '', selected || loaded),
        menuEntry('preload', `MMU_PRELOAD GATE=${gate}`, selected ? loaded : !canCrossload),
        // Change Tool needs a tool mapped to the gate
        selected ? load : menuEntry('changeTool', `MMU_CHANGE_TOOL GATE=${gate}`, !status.hasTool),
        unload,
        menuEntry('eject', `MMU_EJECT GATE=${gate}`, !selected && !canCrossload),
        menuEntry('checkGate', `MMU_CHECK_GATE GATE=${gate}`),
    ]

    if (status.hasNfcReader) {
        const reachable = selected ? !loaded : unloaded || !status.selectedOnSameUnit || canCrossload
        const blocked = status.nfcReaderDisabled || status.gateEmpty || !reachable
        entries.push(menuEntry('scanNfc', `MMU_NFC_SCAN GATE=${gate}`, blocked))
    }

    return entries
}

const MENU_ICONS: Record<MmuGateMenuAction, string> = {
    select: mdiSwapHorizontal,
    preload: mdiDownloadOutline,
    load: mdiDownload,
    unload: mdiUpload,
    eject: mdiEject,
    changeTool: mdiDownload,
    checkGate: mdiCheck,
    scanNfc: mdiNfc,
}

@Component({
    components: { MmuUnitGateMenuItem },
})
export default class MmuUnitGateMenu extends Mixins(BaseMixin, MmuMixin) {
    @VModel({ type: Boolean }) showContextMenu!: boolean
    @Prop({ type: Number, required: true }) readonly gateIndex!: number
    @Prop({ type: Object, default: null }) readonly mmuMachineUnit!: MmuMachineUnit | null
    @Prop({ type: Number, required: true }) readonly selectedGate!: number
    @Prop({ type: Number, required: true }) readonly menuX!: number
    @Prop({ type: Number, required: true }) readonly menuY!: number

    get gateName() {
        return this.gateIndex === TOOL_GATE_BYPASS ? 'Bypass' : this.gateIndex.toString()
    }

    get contextMenuHeader() {
        if (this.gateIndex >= 0) return `${this.$t('Panels.MmuPanel.Gate').toString()} ${this.gateIndex}`

        return this.gateName
    }

    get menuStatus(): MmuGateMenuStatus {
        const unit = this.mmuMachineUnit
        const firstGate = unit?.first_gate ?? 0
        const lastGate = firstGate + (unit?.num_gates ?? this.mmuNumGates)

        return {
            gate: this.gateIndex,
            bypass: this.gateIndex === TOOL_GATE_BYPASS,
            selected: this.gateIndex === this.selectedGate,
            loaded: this.mmuFilamentPos === FILAMENT_POS_LOADED,
            unloaded: this.mmuFilamentPos === FILAMENT_POS_UNLOADED,
            gateEmpty: this.mmu?.gate_status?.[this.gateIndex] === GATE_EMPTY,
            hasTool: this.ttgMap.includes(this.gateIndex),
            canCrossload: unit?.can_crossload ?? false,
            selectedOnSameUnit: this.selectedGate >= firstGate && this.selectedGate < lastGate,
            hasNfcReader: !!unit?.nfc_readers?.[this.gateIndex - firstGate],
            nfcReaderDisabled: (this.mmu?.nfc ?? []).some((nfc) => nfc.gates?.[this.gateIndex]?.enabled === false),
        }
    }

    get contextMenuItems(): MmuUnitGateContextMenuItem[] {
        const entries = mmuGateMenu(this.menuStatus)
        const items = entries.map((entry) => this.menuItem(entry))
        if (this.gateIndex < 0) return items

        items.splice(entries.findIndex((entry) => entry.action === 'checkGate') + 1, 0, {
            icon: mdiDatabaseEdit,
            label: this.$t('Panels.MmuPanel.EditGateMap').toString(),
            loading: '',
            action: { kind: 'call', fn: () => this.editFilament() },
            disabled: false,
        })

        return items
    }

    menuLabel(action: MmuGateMenuAction) {
        const labels: Record<MmuGateMenuAction, TranslateResult> = {
            select: this.$t('Panels.MmuPanel.ButtonSelect'),
            preload: this.$t('Panels.MmuPanel.ButtonPreload'),
            load: this.$t('Panels.MmuPanel.ButtonLoad'),
            unload: this.$t('Panels.MmuPanel.ButtonUnload'),
            eject: this.$t('Panels.MmuPanel.ButtonEject'),
            changeTool: this.$t('Panels.MmuPanel.ButtonChangeTool'),
            checkGate: this.$t('Panels.MmuPanel.ButtonCheckGate'),
            scanNfc: this.$t('Panels.MmuPanel.ButtonScanNfc'),
        }

        return labels[action].toString()
    }

    menuItem(entry: MmuGateMenuEntry): MmuUnitGateContextMenuItem {
        const item = {
            icon: MENU_ICONS[entry.action],
            label: this.menuLabel(entry.action),
            disabled: !this.canSend || entry.disabled,
        }
        if (entry.action === 'select') {
            return { ...item, loading: '', action: { kind: 'call', fn: () => this.selectGate() } }
        }

        const loading = entry.command.split(' ')[0].toLowerCase()

        return { ...item, loading, action: { kind: 'gcode', command: entry.command } }
    }

    closeContextMenu() {
        this.showContextMenu = false
    }

    editFilament() {
        this.$emit('edit-filament', this.gateIndex)
    }

    selectGate() {
        this.$emit('select-gate', this.gateIndex)
    }
}
</script>
