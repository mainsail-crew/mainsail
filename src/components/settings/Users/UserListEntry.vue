<template>
    <settings-row :title="title" :sub-title="subTitle" :icon="icon" dynamic-slot-width>
        <v-btn v-if="canChangePassword" small outlined @click="changePassword">
            <v-icon left small>{{ mdiLockReset }}</v-icon>
            {{ $t('Settings.UsersTab.ChangePassword') }}
        </v-btn>
        <v-btn
            v-if="!isCurrentUser"
            small
            outlined
            class="ml-3 minwidth-0 px-2"
            color="error"
            :aria-label="deleteLabel"
            @click="deleteUser">
            <v-icon small>{{ mdiDelete }}</v-icon>
        </v-btn>
    </settings-row>
</template>

<script lang="ts">
import { Component, Mixins, Prop } from 'vue-property-decorator'
import BaseMixin from '@/components/mixins/base'
import SettingsRow from '@/components/settings/SettingsRow.vue'
import type { AccessUser } from '@/types/moonraker/AccessRPC'
import { mdiAccount, mdiAccountCheck, mdiDelete, mdiLockReset } from '@mdi/js'

@Component({
    components: { SettingsRow },
})
export default class UserListEntry extends Mixins(BaseMixin) {
    mdiDelete = mdiDelete
    mdiLockReset = mdiLockReset

    @Prop({ type: Object, required: true }) readonly user!: AccessUser
    @Prop({ type: Boolean, default: false }) readonly isCurrentUser!: boolean

    get icon(): string {
        return this.isCurrentUser ? mdiAccountCheck : mdiAccount
    }

    get title(): string {
        if (!this.isCurrentUser) return this.user.username

        return this.$t('Settings.UsersTab.CurrentUser', { username: this.user.username }).toString()
    }

    get subTitle(): string {
        const date = this.formatDateTime(this.user.created_on * 1000)
        const createdOn = this.$t('Settings.UsersTab.CreatedOn', { date }).toString()

        return this.user.source === 'ldap' ? `LDAP, ${createdOn}` : createdOn
    }

    // Moonraker can only change the password of the logged in user, and LDAP passwords are managed by the LDAP server
    get canChangePassword(): boolean {
        return this.isCurrentUser && this.user.source === 'moonraker'
    }

    get deleteLabel(): string {
        const key = this.user.source === 'ldap' ? 'RemoveUser' : 'DeleteUser'

        return this.$t(`Settings.UsersTab.${key}`).toString()
    }

    changePassword() {
        this.$emit('change-password', this.user)
    }

    deleteUser() {
        this.$emit('delete-user', this.user)
    }
}
</script>
