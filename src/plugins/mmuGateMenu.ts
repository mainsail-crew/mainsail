export type MmuGateMenuAction =
    'select' | 'preload' | 'load' | 'unload' | 'eject' | 'changeTool' | 'checkGate' | 'scanNfc'

export interface MmuGateMenuStatus {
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

export interface MmuGateMenuEntry {
    action: MmuGateMenuAction
    command: string
    disabled: boolean
}

const entry = (action: MmuGateMenuAction, command: string, disabled = false): MmuGateMenuEntry => ({
    action,
    command,
    disabled,
})

export function mmuGateMenu(status: MmuGateMenuStatus): MmuGateMenuEntry[] {
    const { gate, selected, loaded, unloaded, canCrossload } = status
    const load = entry('load', 'MMU_LOAD', !selected || !unloaded)
    const unload = entry('unload', 'MMU_UNLOAD', !selected || unloaded)

    if (status.bypass) return [entry('select', '', selected || !unloaded), load, unload]

    const entries = [
        entry('select', '', selected || loaded),
        entry('preload', `MMU_PRELOAD GATE=${gate}`, selected ? loaded : !canCrossload),
        // Change Tool needs a tool mapped to the gate
        selected ? load : entry('changeTool', `MMU_CHANGE_TOOL GATE=${gate}`, !status.hasTool),
        unload,
        entry('eject', `MMU_EJECT GATE=${gate}`, !selected && !canCrossload),
        entry('checkGate', `MMU_CHECK_GATE GATE=${gate}`),
    ]

    if (status.hasNfcReader) {
        const reachable = selected ? !loaded : unloaded || !status.selectedOnSameUnit || canCrossload
        const blocked = status.nfcReaderDisabled || status.gateEmpty || !reachable
        entries.push(entry('scanNfc', `MMU_NFC_SCAN GATE=${gate}`, blocked))
    }

    return entries
}
