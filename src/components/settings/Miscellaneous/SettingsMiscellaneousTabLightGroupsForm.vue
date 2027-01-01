<template>
    <v-form ref="form" v-model="formValid">
        <v-card-text>
            <h3 class="text-h5 mb-3">{{ title }}</h3>
            <settings-row :title="$t('Settings.MiscellaneousTab.Name')">
                <v-text-field
                    v-model="groupname"
                    hide-details="auto"
                    :rules="[rules.required, rules.groupUnique]"
                    dense
                    outlined />
            </settings-row>
            <v-divider class="my-2" />
            <settings-row
                :title="$t('Settings.MiscellaneousTab.Start')"
                :sub-title="$t('Settings.MiscellaneousTab.StartDescription')">
                <v-text-field
                    v-model="start"
                    hide-details="auto"
                    type="number"
                    :step="1"
                    :rules="[rules.required, rules.minStart, rules.max]"
                    dense
                    outlined
                    @keyup="revalidateForm" />
            </settings-row>
            <v-divider class="my-2" />
            <settings-row
                :title="$t('Settings.MiscellaneousTab.End')"
                :sub-title="$t('Settings.MiscellaneousTab.EndDescription')">
                <v-text-field
                    v-model="end"
                    hide-details="auto"
                    type="number"
                    :step="1"
                    :rules="[rules.required, rules.minEnd, rules.max]"
                    dense
                    outlined
                    @keyup="revalidateForm" />
            </settings-row>
        </v-card-text>
        <v-card-actions>
            <v-spacer />
            <v-btn text @click="close">{{ $t('Buttons.Cancel') }}</v-btn>
            <v-btn
                v-if="groupId !== null"
                text
                color="primary"
                :disabled="!formValid"
                :loading="loading"
                @click="updateGroup">
                {{ $t('Settings.Update') }}
            </v-btn>
            <v-btn v-else text color="primary" :disabled="!formValid" :loading="loading" @click="storeGroup">
                {{ $t('Settings.Store') }}
            </v-btn>
        </v-card-actions>
    </v-form>
</template>

<script lang="ts">
import { Component, Mixins, Prop, Ref, Watch } from 'vue-property-decorator'
import BaseMixin from '@/components/mixins/base'
import SettingsRow from '@/components/settings/SettingsRow.vue'
import { caseInsensitiveSort } from '@/plugins/helpers'
import { GuiMiscellaneousStateEntry, GuiMiscellaneousStateEntryLightgroup } from '@/store/gui/miscellaneous/types'
import type { LedSettings } from '@/types/klipper/settings'

@Component({
    components: { SettingsRow },
})
export default class SettingsMiscellaneousTabLightGroupsForm extends Mixins(BaseMixin) {
    formValid = false
    groupname = ''
    start = 1
    end = 1
    loading = false

    @Prop({ type: String, required: true }) readonly type!: string
    @Prop({ type: String, required: true }) readonly name!: string
    @Prop({ type: String, default: null }) readonly groupId!: string | null

    @Ref() readonly form!: HTMLFormElement

    get rules() {
        return {
            required: (value: string) => value !== '' || this.$t('Settings.MiscellaneousTab.Required'),
            groupUnique: (value: string) =>
                !this.existsGroupName(value) || this.$t('Settings.MiscellaneousTab.NameExists'),
            minStart: (value: string) => parseInt(value) > 0 || this.$t('Settings.MiscellaneousTab.GreaterThanZero'),
            minEnd: (value: string) =>
                parseInt(value) >= this.start || this.$t('Settings.MiscellaneousTab.HigherThanStart'),
            max: (value: string) =>
                parseInt(value) <= this.chainCount ||
                this.$t('Settings.MiscellaneousTab.LessThanChainCount', { count: this.chainCount }),
        }
    }

    get title() {
        if (this.groupId) return this.$t('Settings.MiscellaneousTab.EditGroup')

        return this.$t('Settings.MiscellaneousTab.CreateGroup')
    }

    get settings(): Partial<LedSettings> {
        if (!this.type || !this.name) return {}

        const key = `${this.type.toLowerCase()} ${this.name.toLowerCase()}`
        const settings = this.$store.state.printer.configfile?.settings?.[key]

        return (settings as Partial<LedSettings> | undefined) ?? {}
    }

    get chainCount(): number {
        return this.settings?.chain_count ?? 1
    }

    get light() {
        if (!this.type || !this.name) return null

        const key = `${this.type} ${this.name}`
        return this.$store.state.printer[key] ?? {}
    }

    get entry(): GuiMiscellaneousStateEntry {
        const entries = this.$store.state.gui.miscellaneous.entries ?? {}

        const key = Object.keys(entries).find((key) => {
            const entry = entries[key]
            return entry.type === this.type && entry.name === this.name
        })

        return entries[key ?? ''] ?? {}
    }

    get groups() {
        if (!this.entry?.lightgroups) return []

        const groups: GuiMiscellaneousStateEntryLightgroup[] = []
        Object.keys(this.entry.lightgroups).forEach((id) => {
            const lightgroup = this.entry.lightgroups[id]
            lightgroup.id = id

            groups.push(lightgroup)
        })

        return caseInsensitiveSort(groups, 'name')
    }

    get group() {
        if (!this.groupId) return null

        return this.groups.find((group) => group.id === this.groupId) ?? null
    }

    @Watch('group', { immediate: true })
    onGroupChanged() {
        this.groupname = this.group?.name ?? ''
        this.start = this.group?.start ?? 1
        this.end = this.group?.end ?? 1
        this.loading = false
    }

    close() {
        this.$emit('close')
    }

    revalidateForm() {
        this.$nextTick(() => {
            this.form?.validate()
        })
    }

    async storeGroup() {
        this.loading = true
        const lightgroup: GuiMiscellaneousStateEntryLightgroup = {
            name: this.groupname,
            // parseInt & toString is just to force integer
            start: parseInt(this.start.toString(), 10),
            end: parseInt(this.end.toString(), 10),
        }

        try {
            await this.$store.dispatch('gui/miscellaneous/storeLightgroup', {
                type: this.type,
                name: this.name,
                lightgroup,
            })
        } finally {
            this.loading = false
        }

        this.close()
    }

    async updateGroup() {
        if (this.groupId === null) return

        this.loading = true
        const lightgroup: GuiMiscellaneousStateEntryLightgroup = {
            name: this.groupname,
            // parseInt & toString is just to force integer
            start: parseInt(this.start.toString(), 10),
            end: parseInt(this.end.toString(), 10),
        }

        try {
            await this.$store.dispatch('gui/miscellaneous/updateLightgroup', {
                type: this.type,
                name: this.name,
                lightgroupId: this.groupId,
                lightgroup,
            })
        } finally {
            this.loading = false
        }

        this.close()
    }

    existsGroupName(name: string) {
        return this.groups.some((group) => group.name === name && group.id !== this.groupId)
    }
}
</script>
