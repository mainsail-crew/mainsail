<template>
    <v-card flat>
        <user-form v-if="showForm" :user="formUser" @close="closeForm" @saved="closeForm" />
        <template v-else>
            <v-card-text>
                <h3 class="text-h5 mb-3">{{ $t('Settings.UsersTab.Users') }}</h3>
                <v-alert v-if="errorMessage" type="error" text dense>{{ errorMessage }}</v-alert>
                <v-progress-linear v-if="loading" indeterminate />
                <p v-else-if="showNoUsers" class="text-center mb-0">{{ $t('Settings.UsersTab.NoUsers') }}</p>
                <div v-for="(user, index) in users" :key="user.username">
                    <v-divider v-if="index" class="my-2" />
                    <user-list-entry
                        :user="user"
                        :is-current-user="user.username === currentUsername"
                        @change-password="openForm"
                        @delete-user="confirmDelete" />
                </div>
            </v-card-text>
            <v-card-actions class="d-flex justify-end">
                <v-btn text color="primary" @click="openForm(null)">{{ $t('Settings.UsersTab.AddUser') }}</v-btn>
            </v-card-actions>
            <v-divider />
            <v-card-text>
                <settings-row
                    :title="$t('Settings.UsersTab.ApiKey')"
                    :sub-title="apiKeyDescription"
                    :icon="mdiKeyVariant"
                    dynamic-slot-width>
                    <v-btn v-if="isApiKeyEnabled" small outlined @click="showApiKeyDialog = true">
                        {{ $t('Settings.UsersTab.ShowApiKey') }}
                    </v-btn>
                </settings-row>
            </v-card-text>
        </template>
        <api-key-dialog v-model="showApiKeyDialog" />
        <confirmation-dialog
            v-model="showDeleteDialog"
            :title="deleteDialogTitle"
            :text="deleteDialogText"
            :action-button-text="deleteDialogButtonText"
            @action="deleteUser" />
    </v-card>
</template>

<script lang="ts">
import { Component, Mixins } from 'vue-property-decorator'
import BaseMixin from '@/components/mixins/base'
import ConfirmationDialog from '@/components/dialogs/ConfirmationDialog.vue'
import SettingsRow from '@/components/settings/SettingsRow.vue'
import ApiKeyDialog from '@/components/settings/Users/ApiKeyDialog.vue'
import UserForm from '@/components/settings/Users/UserForm.vue'
import UserListEntry from '@/components/settings/Users/UserListEntry.vue'
import { isJsonRpcError } from '@/types/moonraker'
import type { AccessUser } from '@/types/moonraker/AccessRPC'
import { mdiKeyVariant } from '@mdi/js'

@Component({
    components: { ApiKeyDialog, ConfirmationDialog, SettingsRow, UserForm, UserListEntry },
})
export default class SettingsUsersTab extends Mixins(BaseMixin) {
    mdiKeyVariant = mdiKeyVariant

    loading = false
    errorMessage = ''

    showForm = false
    formUser: AccessUser | null = null

    showDeleteDialog = false
    userToDelete: AccessUser | null = null

    showApiKeyDialog = false

    get users(): AccessUser[] {
        return this.$store.state.server.authorization.users
    }

    get currentUsername(): string | null {
        return this.$store.state.server.authorization.currentUsername
    }

    get showNoUsers(): boolean {
        return this.users.length === 0 && !this.errorMessage
    }

    // Moonraker only deletes its local copy of an LDAP user, the next login creates it again
    get isLdapUserToDelete(): boolean {
        return this.userToDelete?.source === 'ldap'
    }

    get deleteDialogTitle(): string {
        return this.$t(`Settings.UsersTab.${this.isLdapUserToDelete ? 'RemoveUser' : 'DeleteUser'}`).toString()
    }

    get deleteDialogButtonText(): string {
        return this.$t(`Buttons.${this.isLdapUserToDelete ? 'Remove' : 'Delete'}`).toString()
    }

    get deleteDialogText(): string {
        const key = this.isLdapUserToDelete ? 'RemoveUserQuestion' : 'DeleteUserQuestion'

        return this.$t(`Settings.UsersTab.${key}`, {
            username: this.userToDelete?.username ?? '',
        }).toString()
    }

    // Moonraker also returns the key if it is disabled, but rejects all requests that use it
    get isApiKeyEnabled(): boolean {
        return this.$store.state.server.config?.config?.authorization?.enable_api_key !== false
    }

    get apiKeyDescription(): string {
        const key = this.isApiKeyEnabled ? 'ApiKeyDescription' : 'ApiKeyDisabled'

        return this.$t(`Settings.UsersTab.${key}`).toString()
    }

    created() {
        this.loadUsers()
    }

    async loadUsers() {
        this.loading = true
        this.errorMessage = ''

        try {
            await this.$store.dispatch('server/authorization/loadUsers')
        } catch (error) {
            this.showError('Failed to load users', error)
        } finally {
            this.loading = false
        }
    }

    openForm(user: AccessUser | null) {
        this.formUser = user
        this.showForm = true
    }

    closeForm() {
        this.showForm = false
    }

    confirmDelete(user: AccessUser) {
        this.userToDelete = user
        this.showDeleteDialog = true
    }

    /** The list is updated by the notify_user_deleted notification */
    async deleteUser() {
        if (!this.userToDelete) return

        this.errorMessage = ''

        try {
            await this.$socket.request('access.delete_user', { username: this.userToDelete.username })
        } catch (error) {
            this.showError('Failed to delete user', error)
        }
    }

    showError(message: string, error: unknown) {
        window.console.error(`[SettingsUsersTab] ${message}`, error)
        this.errorMessage = isJsonRpcError(error)
            ? error.message
            : this.$t('Settings.UsersTab.RequestFailed').toString()
    }
}
</script>
