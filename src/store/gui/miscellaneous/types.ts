export interface GuiMiscellaneousState {
    entries: Record<string, GuiMiscellaneousStateEntry>
}

export interface GuiMiscellaneousStateEntry {
    id?: string
    type: string
    name: string
    lightgroups: Record<string, GuiMiscellaneousStateEntryLightgroup>
    presets: Record<string, GuiMiscellaneousStateEntryPreset>
}

export interface GuiMiscellaneousStateEntryLightgroup {
    id?: string
    name: string
    start: number
    end: number
}

/** A lightgroup in the settings, the id is the key of the lightgroup in the state */
export interface GuiMiscellaneousLightgroup extends GuiMiscellaneousStateEntryLightgroup {
    id: string
}

export interface GuiMiscellaneousStateEntryPreset {
    id?: string
    name: string
    red: number | null
    blue: number | null
    green: number | null
    white: number | null
}

/** A light preset in the settings, the id is the key of the preset in the state */
export interface GuiMiscellaneousPreset extends GuiMiscellaneousStateEntryPreset {
    id: string
}
