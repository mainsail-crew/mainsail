export interface GuiMacrosState {
    mode: 'simple' | 'expert'
    hiddenMacros: string[]
    macrogroups: Record<string, GuiMacrosStateMacrogroup>
}

export interface GuiMacrosStateMacrogroup {
    id: string | null
    name: string
    color: 'primary' | 'secondary' | 'success' | 'warning' | 'error' | 'custom'
    colorCustom?: string
    showInStandby: boolean
    showInPrinting: boolean
    showInPause: boolean
    macros?: GuiMacrosStateMacrogroupMacro[]
}

/** A macrogroup as the getters return it, the id is the key of the macrogroup in the state */
export interface GuiMacrosMacrogroup extends GuiMacrosStateMacrogroup {
    id: string
}

export interface GuiMacrosStateMacrogroupMacro {
    pos: number
    name: string
    color: 'group' | 'primary' | 'secondary' | 'success' | 'warning' | 'error'
    showInStandby: boolean
    showInPrinting: boolean
    showInPause: boolean
}
