<template>
    <div>
        <template v-if="!boolFormEdit || !editGroup">
            <v-card-text>
                <h3 class="text-h5 mb-3">{{ $t('Settings.MacrosTab.Macrogroups') }}</h3>
                <template v-if="groups.length">
                    <div v-for="(group, index) in groups" :key="index">
                        <v-divider v-if="index" class="my-2" />
                        <settings-row
                            :title="group.name !== '' ? group.name : '<' + $t('Settings.MacrosTab.UnknownGroup') + '>'"
                            :sub-title="
                                $tc('Settings.MacrosTab.CountMacros', group.macros?.length ?? 0, {
                                    count: group.macros?.length ?? 0,
                                })
                            "
                            :dynamic-slot-width="true">
                            <v-btn small outlined class="ml-3" @click="editMacrogroup(group)">
                                <v-icon left small>{{ mdiPencil }}</v-icon>
                                {{ $t('Settings.Edit') }}
                            </v-btn>
                            <v-btn
                                small
                                outlined
                                class="ml-3 minwidth-0 px-2"
                                color="error"
                                @click="deleteMacrogroup(group.id)">
                                <v-icon small>{{ mdiDelete }}</v-icon>
                            </v-btn>
                        </settings-row>
                    </div>
                </template>
                <template v-else>
                    <v-row>
                        <v-col>
                            <p class="mb-0 text-center font-italic">{{ $t('Settings.MacrosTab.NoGroups') }}</p>
                        </v-col>
                    </v-row>
                </template>
            </v-card-text>
            <v-card-actions class="d-flex justify-end">
                <v-btn text color="primary" @click="addGroup">{{ $t('Settings.MacrosTab.AddGroup') }}</v-btn>
            </v-card-actions>
        </template>
        <template v-else>
            <v-card-text>
                <h3 class="text-h5 mb-3">{{ $t('Settings.MacrosTab.EditGroup') }}</h3>
                <settings-row :title="$t('Settings.MacrosTab.Name')">
                    <v-text-field
                        v-model="editGroup.name"
                        hide-details="auto"
                        :rules="[rules.required, rules.groupUnique]"
                        dense
                        outlined
                        @change="updateGroupOptionName" />
                </settings-row>
                <v-divider class="my-2" />
                <settings-row :title="$t('Settings.MacrosTab.Color')">
                    <v-select
                        v-model="editGroup.color"
                        :items="groupColors"
                        outlined
                        dense
                        hide-details
                        attach
                        @change="updateGroupOptionColor" />
                </settings-row>
                <template v-if="editGroup?.color === 'custom'">
                    <v-divider class="my-2" />
                    <settings-row :title="$t('Settings.MacrosTab.CustomColor')">
                        <v-menu bottom left offset-y :close-on-content-click="false">
                            <template #activator="{ on, attrs }">
                                <v-btn
                                    v-bind="attrs"
                                    :color="editGroup.colorCustom"
                                    class="minwidth-0 px-5"
                                    small
                                    v-on="on" />
                            </template>
                            <v-color-picker
                                :value="editGroup.colorCustom"
                                hide-mode-switch
                                mode="rgba"
                                @update:color="updateGroupOptionColorCustom" />
                        </v-menu>
                    </settings-row>
                </template>
                <v-divider class="my-2" />
                <settings-row :title="$t('Settings.MacrosTab.Status')">
                    <v-tooltip top>
                        <template #activator="{ on, attrs }">
                            <v-btn
                                small
                                outlined
                                v-bind="attrs"
                                class="ml-3 minwidth-0 px-2"
                                :color="editGroup?.showInStandby ? '' : 'secondary'"
                                v-on="on"
                                @click="updateGroupOptionShowInStandby(!editGroup?.showInStandby)">
                                <v-icon small>{{ mdiSleep }}</v-icon>
                            </v-btn>
                        </template>
                        <span>{{ $t('Settings.MacrosTab.ShowInStateStandby') }}</span>
                    </v-tooltip>
                    <v-tooltip top>
                        <template #activator="{ on, attrs }">
                            <v-btn
                                small
                                outlined
                                v-bind="attrs"
                                class="ml-3 minwidth-0 px-2"
                                :color="editGroup?.showInPause ? '' : 'secondary'"
                                v-on="on"
                                @click="updateGroupOptionShowInPause(!editGroup?.showInPause)">
                                <v-icon small>{{ mdiPause }}</v-icon>
                            </v-btn>
                        </template>
                        <span>{{ $t('Settings.MacrosTab.ShowInStatePaused') }}</span>
                    </v-tooltip>
                    <v-tooltip top>
                        <template #activator="{ on, attrs }">
                            <v-btn
                                small
                                outlined
                                v-bind="attrs"
                                class="ml-3 minwidth-0 px-2"
                                :color="editGroup?.showInPrinting ? '' : 'secondary'"
                                v-on="on"
                                @click="updateGroupOptionShowInPrinting(!editGroup?.showInPrinting)">
                                <v-icon small>{{ mdiPrinter3dNozzle }}</v-icon>
                            </v-btn>
                        </template>
                        <span>{{ $t('Settings.MacrosTab.ShowInStatePrinting') }}</span>
                    </v-tooltip>
                </settings-row>
                <v-divider class="my-2" />
                <h3 class="text-h5 mt-6 mb-3">{{ $t('Settings.MacrosTab.GroupMacros') }}</h3>
                <template v-if="editGroup?.macros && editGroup?.macros?.length">
                    <draggable
                        v-model="editGroupMacros"
                        handle=".handle"
                        ghost-class="ghost"
                        group="macros"
                        :force-fallback="true"
                        @change="updateMacroOrder">
                        <v-row
                            v-for="(macro, index) in editGroupMacros"
                            :key="macro.name"
                            class="my-2 mx-0"
                            :style="draggableBgStyle">
                            <v-col class="col-auto pr-0 d-flex py-2">
                                <v-icon class="handle">{{ mdiDragVertical }}</v-icon>
                            </v-col>
                            <v-col class="py-2">
                                <settings-row
                                    :key="'groupMacro_macro_' + index"
                                    :title="macro.name"
                                    :sub-title="getMacroDescription(macro.name)"
                                    :dynamic-slot-width="true">
                                    <template v-if="existsMacro(macro.name)">
                                        <v-tooltip top>
                                            <template #activator="{ on, attrs }">
                                                <v-btn
                                                    small
                                                    outlined
                                                    v-bind="attrs"
                                                    class="ml-3 minwidth-0 px-2"
                                                    :color="macro.color"
                                                    v-on="on"
                                                    @click="changeColorMacroFromGroup(macro)">
                                                    <v-icon small left>{{ mdiPalette }}</v-icon>
                                                    {{ macro.color }}
                                                </v-btn>
                                            </template>
                                            <span>{{ $t('Settings.MacrosTab.ChangeMacroColor') }}</span>
                                        </v-tooltip>
                                        <v-tooltip top>
                                            <template #activator="{ on, attrs }">
                                                <v-btn
                                                    small
                                                    outlined
                                                    v-bind="attrs"
                                                    class="ml-3 minwidth-0 px-2"
                                                    :color="macro.showInStandby ? '' : 'secondary'"
                                                    v-on="on"
                                                    @click="
                                                        updateMacroFromGroup(
                                                            macro,
                                                            'showInStandby',
                                                            !macro.showInStandby
                                                        )
                                                    ">
                                                    <v-icon small>{{ mdiSleep }}</v-icon>
                                                </v-btn>
                                            </template>
                                            <span>{{ $t('Settings.MacrosTab.ShowInStateStandby') }}</span>
                                        </v-tooltip>
                                        <v-tooltip top>
                                            <template #activator="{ on, attrs }">
                                                <v-btn
                                                    small
                                                    outlined
                                                    v-bind="attrs"
                                                    class="ml-3 minwidth-0 px-2"
                                                    :color="macro.showInPause ? '' : 'secondary'"
                                                    v-on="on"
                                                    @click="
                                                        updateMacroFromGroup(macro, 'showInPause', !macro.showInPause)
                                                    ">
                                                    <v-icon small>{{ mdiPause }}</v-icon>
                                                </v-btn>
                                            </template>
                                            <span>{{ $t('Settings.MacrosTab.ShowInStatePaused') }}</span>
                                        </v-tooltip>
                                        <v-tooltip top>
                                            <template #activator="{ on, attrs }">
                                                <v-btn
                                                    small
                                                    outlined
                                                    v-bind="attrs"
                                                    class="ml-3 minwidth-0 px-2"
                                                    :color="macro.showInPrinting ? '' : 'secondary'"
                                                    v-on="on"
                                                    @click="
                                                        updateMacroFromGroup(
                                                            macro,
                                                            'showInPrinting',
                                                            !macro.showInPrinting
                                                        )
                                                    ">
                                                    <v-icon small>{{ mdiPrinter3dNozzle }}</v-icon>
                                                </v-btn>
                                            </template>
                                            <span>{{ $t('Settings.MacrosTab.ShowInStatePrinting') }}</span>
                                        </v-tooltip>
                                    </template>
                                    <v-tooltip top>
                                        <template #activator="{ on, attrs }">
                                            <v-btn
                                                small
                                                outlined
                                                v-bind="attrs"
                                                class="ml-3 minwidth-0 px-2"
                                                color="error"
                                                v-on="on"
                                                @click="removeMacroFromGroup(macro)">
                                                <v-icon small>{{ mdiDelete }}</v-icon>
                                            </v-btn>
                                        </template>
                                        <span>{{ $t('Settings.MacrosTab.DeleteMacroFromGroup') }}</span>
                                    </v-tooltip>
                                </settings-row>
                            </v-col>
                        </v-row>
                    </draggable>
                </template>
                <template v-else>
                    <v-row>
                        <v-col>
                            <p class="mb-0 text-center font-italic">{{ $t('Settings.MacrosTab.NoMacrosInGroup') }}</p>
                        </v-col>
                    </v-row>
                </template>
                <v-row class="mt-6 mb-3 flex-column flex-md-row">
                    <v-col class="py-0 align-content-center mb-3 mb-md-0">
                        <h3 class="text-h5">{{ $t('Settings.MacrosTab.AvailableMacros') }}</h3>
                    </v-col>
                    <v-col class="py-0">
                        <v-text-field
                            v-model="searchMacros"
                            :append-icon="mdiMagnify"
                            :label="$t('Settings.MacrosTab.Search')"
                            single-line
                            outlined
                            clearable
                            hide-details
                            dense />
                    </v-col>
                </v-row>
                <template v-if="availableMacros.length">
                    <template v-for="(macro, index) in availableMacros">
                        <v-divider v-if="index" :key="'availableMacro_deliver_' + index" class="my-2"></v-divider>
                        <settings-row
                            :key="'availableMacro_macro_' + index"
                            :title="macro.name"
                            :sub-title="macro.description"
                            :dynamic-slot-width="true">
                            <v-btn small outlined class="ml-3" @click="addMacroToGroup(macro)">
                                <v-icon left small>{{ mdiPlus }}</v-icon>
                                {{ $t('Settings.MacrosTab.Add') }}
                            </v-btn>
                        </settings-row>
                    </template>
                </template>
                <template v-else>
                    <v-row>
                        <v-col>
                            <p class="mb-0 text-center font-italic">{{ $t('Settings.MacrosTab.NoAvailableMacros') }}</p>
                        </v-col>
                    </v-row>
                </template>
            </v-card-text>
            <v-card-actions class="d-flex justify-end">
                <v-btn text @click="cancelEditMacrogroup">{{ $t('Buttons.Close') }}</v-btn>
            </v-card-actions>
        </template>
    </div>
</template>

<script lang="ts">
import { Component, Mixins, Watch } from 'vue-property-decorator'
import BaseMixin from '@/components/mixins/base'
import ThemeMixin from '@/components/mixins/theme'
import draggable from 'vuedraggable'
import SettingsRow from '@/components/settings/SettingsRow.vue'
import { Debounce } from 'vue-debounce-decorator'
import { PrinterStateMacro } from '@/store/printer/types'
import { GuiMacrosMacrogroup, GuiMacrosStateMacrogroup, GuiMacrosStateMacrogroupMacro } from '@/store/gui/macros/types'
import {
    mdiDelete,
    mdiSleep,
    mdiPause,
    mdiPrinter3dNozzle,
    mdiPlus,
    mdiDragVertical,
    mdiPalette,
    mdiPencil,
    mdiMagnify,
} from '@mdi/js'
import { clearColorObject, ColorPickerValue } from '@/plugins/helpers'
import { DraggableChangeEvent } from '@/types/vuedraggable'

@Component({
    components: { SettingsRow, draggable },
})
export default class SettingsMacrosTabExpert extends Mixins(BaseMixin, ThemeMixin) {
    /**
     * Icons
     */
    mdiPencil = mdiPencil
    mdiDelete = mdiDelete
    mdiSleep = mdiSleep
    mdiPause = mdiPause
    mdiPrinter3dNozzle = mdiPrinter3dNozzle
    mdiPlus = mdiPlus
    mdiDragVertical = mdiDragVertical
    mdiPalette = mdiPalette
    mdiMagnify = mdiMagnify

    private boolFormEdit = false
    private editGroupId = ''
    private searchMacros: string | null = null

    get rules() {
        return {
            required: (value: string) => value !== '' || this.$t('Files.InvalidNameEmpty'),
            groupUnique: (value: string) => !this.existsGroupName(value) || this.$t('Files.InvalidNameAlreadyExists'),
        }
    }

    get groupColors() {
        return [
            {
                text: this.$t('Settings.MacrosTab.Primary'),
                value: 'primary',
            },
            {
                text: this.$t('Settings.MacrosTab.Secondary'),
                value: 'secondary',
            },
            {
                text: this.$t('Settings.MacrosTab.Success'),
                value: 'success',
            },
            {
                text: this.$t('Settings.MacrosTab.Warning'),
                value: 'warning',
            },
            {
                text: this.$t('Settings.MacrosTab.Error'),
                value: 'error',
            },
            {
                text: this.$t('Settings.MacrosTab.Custom'),
                value: 'custom',
            },
        ]
    }

    get macroColors() {
        const colors = [...this.groupColors]
        const indexCustom = colors.findIndex((color) => color.value === 'custom')
        if (indexCustom !== -1) colors.splice(indexCustom, 1)

        colors.push({
            text: this.$t('Settings.MacrosTab.Group'),
            value: 'group',
        })

        return colors
    }

    get allMacros(): PrinterStateMacro[] {
        return this.$store.getters['printer/macros'] ?? []
    }

    get filteredMacros() {
        const search = (this.searchMacros ?? '').toLowerCase()

        return this.allMacros.filter((macro: PrinterStateMacro) => {
            return macro.name.toLowerCase().includes(search) || macro.description?.toLowerCase().includes(search)
        })
    }

    get availableMacros() {
        return this.filteredMacros.filter((m: PrinterStateMacro) => !this.editGroupUsedMacros.includes(m.name))
    }

    get groups() {
        return this.$store.getters['gui/macros/getAllMacrogroups'] ?? []
    }

    get editGroupUsedMacros() {
        return this.editGroup?.macros?.map((m: GuiMacrosStateMacrogroupMacro) => m.name) ?? []
    }

    get editGroup(): GuiMacrosStateMacrogroup | null {
        return this.$store.state.gui.macros.macrogroups[this.editGroupId] ?? null
    }

    /** The form is only visible, if the edited group still exists */
    get isEditing(): boolean {
        return this.boolFormEdit && this.editGroup !== null
    }

    get editGroupMacros() {
        const macros = this.editGroup?.macros ?? []
        macros.sort((a: GuiMacrosStateMacrogroupMacro, b: GuiMacrosStateMacrogroupMacro) => a.pos - b.pos)

        return macros
    }

    set editGroupMacros(newVal) {}

    existsGroupName(name: string) {
        return (
            this.groups.findIndex(
                (group: GuiMacrosStateMacrogroup) => group.name === name && group.id != this.editGroupId
            ) >= 0
        )
    }

    updateShowGeneral(newVal: boolean) {
        this.$emit('update:showGeneral', newVal)
    }

    async addGroup() {
        this.editGroupId = await this.$store.dispatch('gui/macros/groupStore', {
            name: '',
            color: 'primary',
            colorCustom: '#fff',
            showInStandby: true,
            showInPause: true,
            showInPrinting: true,
        })

        this.boolFormEdit = true
    }

    editMacrogroup(group: GuiMacrosMacrogroup) {
        this.boolFormEdit = true
        this.editGroupId = group.id
    }

    deleteMacrogroup(id: string) {
        this.$store.dispatch('gui/macros/groupDelete', id)
    }

    addMacroToGroup(macro: PrinterStateMacro) {
        this.$store.dispatch('gui/macros/addMacroToMacrogroup', {
            id: this.editGroupId,
            macro: macro.name,
        })
    }

    updateMacroFromGroup(
        macro: GuiMacrosStateMacrogroupMacro,
        option: keyof GuiMacrosStateMacrogroupMacro,
        value: boolean | string | number
    ) {
        this.$store.dispatch('gui/macros/updateMacroFromMacrogroup', {
            id: this.editGroupId,
            macro: macro.name,
            option: option,
            value: value,
        })
    }

    updateMacroOrder(output: DraggableChangeEvent<GuiMacrosStateMacrogroupMacro>) {
        if (!output.moved) return

        const oldIndex = output.moved.oldIndex
        const newIndex = output.moved.newIndex

        const sortedMacros = [...this.editGroupMacros]
        const positions = sortedMacros.map((macro) => macro.pos)

        const [movedMacro] = sortedMacros.splice(oldIndex, 1)
        sortedMacros.splice(newIndex, 0, movedMacro)

        const macros = sortedMacros.map((macro, index) => ({ ...macro, pos: positions[index] }))

        this.$store.dispatch('gui/macros/groupUpdate', { id: this.editGroupId, values: { macros } })
    }

    changeColorMacroFromGroup(macro: GuiMacrosStateMacrogroupMacro) {
        let index = this.macroColors.findIndex((color) => color.value === macro.color) + 1
        const maxIndex = this.macroColors.length - 1

        if (index > maxIndex) index = 0
        const newColor = this.macroColors[index].value

        this.updateMacroFromGroup(macro, 'color', newColor)
    }

    removeMacroFromGroup(macro: GuiMacrosStateMacrogroupMacro) {
        this.$store.dispatch('gui/macros/removeMacroFromMacrogroup', {
            id: this.editGroupId,
            macro: macro.name,
        })
    }

    existsMacro(macroname: string) {
        return (
            this.allMacros.findIndex((m: PrinterStateMacro) => m.name.toLowerCase() === macroname.toLowerCase()) !== -1
        )
    }

    getMacroDescription(macroname: string) {
        const macro = this.allMacros.find((m: PrinterStateMacro) => m.name.toLowerCase() === macroname.toLowerCase())
        if (!macro) return this.$t('Settings.MacrosTab.DeletedMacro')

        return macro?.description ?? null
    }

    updateMacrogroupOption(option: string, newVal: boolean | string) {
        const values: Record<string, boolean | string> = {}
        values[option] = newVal

        this.$store.dispatch('gui/macros/groupUpdate', {
            id: this.editGroupId,
            values,
        })
    }

    @Debounce(250)
    updateGroupOptionName(newVal: string) {
        this.updateMacrogroupOption('name', newVal)
    }

    updateGroupOptionColor(newVal: string) {
        this.updateMacrogroupOption('color', newVal)
    }

    @Debounce(250)
    updateGroupOptionColorCustom(newVal: ColorPickerValue) {
        this.updateMacrogroupOption('colorCustom', clearColorObject(newVal))
    }

    updateGroupOptionShowInStandby(newVal: boolean) {
        this.updateMacrogroupOption('showInStandby', newVal)
    }

    updateGroupOptionShowInPause(newVal: boolean) {
        this.updateMacrogroupOption('showInPause', newVal)
    }

    updateGroupOptionShowInPrinting(newVal: boolean) {
        this.updateMacrogroupOption('showInPrinting', newVal)
    }

    @Watch('isEditing')
    isEditingChanged(newVal: boolean) {
        this.updateShowGeneral(!newVal)
    }

    cancelEditMacrogroup() {
        this.boolFormEdit = false
        this.$emit('scrollToTop')
    }
}
</script>
