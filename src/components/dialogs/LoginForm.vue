<template>
    <v-form v-model="formValid" @submit.prevent="submit">
        <v-card-text class="pa-6">
            <v-alert v-if="showUntrustedHint" type="info" text dense class="mb-5">
                {{ $t('LoginDialog.UntrustedHint') }}
            </v-alert>
            <v-alert v-if="errorMessage" type="error" text dense class="mb-5">
                {{ errorMessage }}
            </v-alert>

            <v-text-field
                v-model="username"
                :rules="usernameRules"
                :label="$t('LoginDialog.Username')"
                :prepend-inner-icon="mdiAccount"
                name="username"
                autocomplete="username"
                autocapitalize="none"
                spellcheck="false"
                autofocus
                required
                outlined
                hide-details="auto"
                class="mb-4"
                @keyup.enter="focusPassword" />

            <v-text-field
                ref="password"
                v-model="password"
                :rules="passwordRules"
                :label="$t('LoginDialog.Password')"
                :type="showPassword ? 'text' : 'password'"
                :prepend-inner-icon="mdiLock"
                :append-icon="showPassword ? mdiEyeOff : mdiEye"
                name="password"
                autocomplete="current-password"
                required
                outlined
                hide-details="auto"
                class="mb-4"
                @click:append="showPassword = !showPassword" />

            <v-select
                v-if="availableSources.length > 1"
                v-model="source"
                :items="sourceItems"
                :label="$t('LoginDialog.AuthSource')"
                :prepend-inner-icon="mdiShieldAccount"
                outlined
                hide-details="auto"
                class="mb-4" />

            <v-btn color="primary" type="submit" block x-large class="mt-6" :disabled="!formValid" :loading="isLoading">
                {{ $t('LoginDialog.Login') }}
            </v-btn>
            <slot name="actions" />

            <div v-if="!hideHelp" class="d-flex flex-wrap justify-space-between text-body-2 mt-4">
                <a :href="docsUrlForgotPassword" target="_blank" rel="noopener">
                    {{ $t('LoginDialog.ForgotPassword') }}
                </a>
                <a :href="docsUrlLoginDialog" target="_blank" rel="noopener">
                    {{ $t('LoginDialog.WhyLogin') }}
                </a>
            </div>
        </v-card-text>
    </v-form>
</template>

<script lang="ts">
import { Component, Mixins, Prop, Ref, Watch } from 'vue-property-decorator'
import BaseMixin from '@/components/mixins/base'
import { docsUrlForgotPassword, docsUrlLoginDialog } from '@/store/variables'
import { MoonrakerAuthLoginRequest, MoonrakerAuthSource } from '@/store/socket/types'
import { mdiAccount, mdiEye, mdiEyeOff, mdiLock, mdiShieldAccount } from '@mdi/js'
import { isAxiosError } from 'axios'

// product names, so they are not translated
const SOURCE_NAMES: Record<string, string> = {
    moonraker: 'Moonraker',
    ldap: 'LDAP',
}

@Component
export default class LoginForm extends Mixins(BaseMixin) {
    mdiAccount = mdiAccount
    mdiEye = mdiEye
    mdiEyeOff = mdiEyeOff
    mdiLock = mdiLock
    mdiShieldAccount = mdiShieldAccount

    docsUrlForgotPassword = docsUrlForgotPassword
    docsUrlLoginDialog = docsUrlLoginDialog

    /** Sends the credentials to Moonraker. A rejection is shown as an error in the form. */
    @Prop({ type: Function, required: true }) readonly login!: (request: MoonrakerAuthLoginRequest) => Promise<void>
    @Prop({ type: Array, required: true }) readonly availableSources!: MoonrakerAuthSource[]
    @Prop({ type: String, required: true }) readonly defaultSource!: MoonrakerAuthSource
    @Prop({ type: Boolean, default: false }) readonly showUntrustedHint!: boolean
    @Prop({ type: Boolean, default: false }) readonly hideHelp!: boolean

    @Ref('password') readonly inputPassword!: HTMLInputElement

    formValid = false
    username = ''
    password = ''
    source: MoonrakerAuthSource = 'moonraker'
    showPassword = false
    isLoading = false
    errorMessage = ''

    get usernameRules() {
        return [(v: string) => !!v || this.$t('LoginDialog.UsernameRequired')]
    }

    get passwordRules() {
        return [(v: string) => !!v || this.$t('LoginDialog.PasswordRequired')]
    }

    get sourceItems(): { text: string; value: string }[] {
        return this.availableSources.map((source) => ({ text: SOURCE_NAMES[source] ?? source, value: source }))
    }

    @Watch('defaultSource', { immediate: true })
    onDefaultSourceChanged(newVal: MoonrakerAuthSource) {
        this.source = newVal
    }

    focusPassword() {
        this.inputPassword?.focus()
    }

    async submit() {
        this.isLoading = true
        this.errorMessage = ''

        try {
            await this.login({ username: this.username, password: this.password, source: this.source })
            this.password = ''
        } catch (error) {
            window.console.error('Login failed:', error)

            const serverMessage = isAxiosError(error) ? error.response?.data?.error?.message : null
            this.errorMessage = serverMessage || this.$t('LoginDialog.LoginFailed').toString()
        } finally {
            this.isLoading = false
        }
    }
}
</script>
