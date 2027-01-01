export interface GuiPresetsState {
    presets: Record<string, GuiPresetsStatePreset>
    cooldownGcode: string
}

export interface GuiPresetsStatePreset {
    id?: string | null
    name: string
    gcode: string
    values: Record<string, GuiPresetsStatePresetHeaterSetting>
}

/** A preset as the getters return it, the id is the key of the preset in the state */
export interface GuiPresetsPreset extends GuiPresetsStatePreset {
    id: string
}

interface GuiPresetsStatePresetHeaterSetting {
    bool: boolean
    type: 'heater' | 'temperature_fan'
    value: number
}

export interface GuiPresetsHeaterPreset {
    value: number
    text: string
}
