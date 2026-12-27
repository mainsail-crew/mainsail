<template>
    <v-form v-model="valid" @submit.prevent="submit">
        <v-card-title>{{ title }}</v-card-title>
        <v-card-text>
            <v-alert v-if="errorMessage" type="error" text dense>{{ errorMessage }}</v-alert>
            <settings-row :title="$t('Settings.UsersTab.Username')">
                <v-text-field
                    v-model="username"
                    :rules="usernameRules"
                    :disabled="!isNewUser"
                    autocomplete="username"
                    hide-details="auto"
                    dense
                    outlined />
            </settings-row>
            <template v-if="!isNewUser">
                <v-divider class="my-2" />
                <settings-row :title="$t('Settings.UsersTab.CurrentPassword')">
                    <v-text-field
                        v-model="currentPassword"
                        :rules="requiredRules"
                        type="password"
                        autocomplete="current-password"
                        hide-details="auto"
                        dense
                        outlined />
                </settings-row>
            </template>
            <v-divider class="my-2" />
            <settings-row :title="passwordTitle">
                <v-text-field
                    v-model="password"
                    :rules="passwordRules"
                    :error-messages="passwordErrors"
                    type="password"
                    autocomplete="new-password"
                    hide-details="auto"
                    dense
                    outlined />
            </settings-row>
            <v-divider class="my-2" />
            <settings-row :title="$t('Settings.UsersTab.RepeatPassword')">
                <v-text-field
                    v-model="repeatedPassword"
                    :rules="requiredRules"
                    :error-messages="repeatedPasswordErrors"
                    type="password"
                    autocomplete="new-password"
                    hide-details="auto"
                    dense
                    outlined />
            </settings-row>
        </v-card-text>
        <v-card-actions class="d-flex justify-end">
            <v-btn text @click="close">{{ $t('Buttons.Cancel') }}</v-btn>
            <v-btn text color="primary" type="submit" :disabled="!valid" :loading="loading">
                {{ title }}
            </v-btn>
        </v-card-actions>
    </v-form>
</template>

<script lang="ts">
import { Component, Mixins, Prop } from 'vue-property-decorator'
import BaseMixin from '@/components/mixins/base'
import SettingsRow from '@/components/settings/SettingsRow.vue'
import { isJsonRpcError } from '@/types/moonraker'
import type { AccessUser } from '@/types/moonraker/AccessRPC'

// Moonraker doesn't check these limits
const MAX_USERNAME_LENGTH = 60
const MIN_PASSWORD_LENGTH = 4

@Component({
    components: { SettingsRow },
})
export default class UserForm extends Mixins(BaseMixin) {
    /** The user whose password is changed, or null to create a new user */
    @Prop({ type: Object, default: null }) readonly user!: Pick<AccessUser, 'username'> | null

    valid = false
    loading = false
    errorMessage = ''
    username = ''
    currentPassword = ''
    password = ''
    repeatedPassword = ''

    get isNewUser(): boolean {
        return this.user === null
    }

    get title(): string {
        const key = this.isNewUser ? 'AddUser' : 'ChangePassword'

        return this.$t(`Settings.UsersTab.${key}`).toString()
    }

    get passwordTitle(): string {
        const key = this.isNewUser ? 'Password' : 'NewPassword'

        return this.$t(`Settings.UsersTab.${key}`).toString()
    }

    get requiredRules() {
        return [(value: string) => !!value || this.$t('Settings.UsersTab.Required')]
    }

    get usernameRules() {
        // the username of an existing user can't be changed, so it must not block a password change
        if (!this.isNewUser) return []

        return [
            ...this.requiredRules,
            (value: string) =>
                value.length <= MAX_USERNAME_LENGTH ||
                this.$t('Settings.UsersTab.UsernameTooLong', { count: MAX_USERNAME_LENGTH }),
        ]
    }

    get passwordRules() {
        return [
            ...this.requiredRules,
            (value: string) =>
                value.length >= MIN_PASSWORD_LENGTH ||
                this.$t('Settings.UsersTab.PasswordTooShort', { count: MIN_PASSWORD_LENGTH }),
        ]
    }

    // passwordErrors and repeatedPasswordErrors are not rules, because Vuetify doesn't check the rules of a field
    // again when another field changes
    get passwordErrors(): string[] {
        if (!this.password || this.password !== this.username) return []

        return [this.$t('Settings.UsersTab.PasswordEqualsUsername').toString()]
    }

    get repeatedPasswordErrors(): string[] {
        if (!this.repeatedPassword || this.repeatedPassword === this.password) return []

        return [this.$t('Settings.UsersTab.PasswordsDoNotMatch').toString()]
    }

    created() {
        this.username = this.user?.username ?? ''
    }

    async submit() {
        if (!this.valid || this.loading) return

        this.loading = true
        this.errorMessage = ''

        try {
            await this.save()
            this.$emit('saved')
        } catch (error) {
            window.console.error('[UserForm] Failed to save user', error)
            this.errorMessage = isJsonRpcError(error)
                ? error.message
                : this.$t('Settings.UsersTab.RequestFailed').toString()
        } finally {
            this.loading = false
        }
    }

    async save(): Promise<void> {
        if (this.isNewUser) {
            await this.$store.dispatch('server/authorization/createUser', {
                username: this.username,
                password: this.password,
            })
            return
        }

        await this.$socket.request('access.user.password', {
            password: this.currentPassword,
            new_password: this.password,
        })
    }

    close() {
        this.$emit('close')
    }
}
</script>
