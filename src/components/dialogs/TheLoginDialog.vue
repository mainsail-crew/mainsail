<template>
    <v-dialog :value="true" persistent :width="400">
        <v-card class="the-login-dialog overflow-hidden">
            <login-dialog-header :title="$t('LoginDialog.Login')" />
            <login-form
                :login="login"
                :available-sources="availableSources"
                :default-source="defaultSource"
                :show-untrusted-hint="showUntrustedHint" />
        </v-card>
    </v-dialog>
</template>

<script lang="ts">
import { Component, Mixins } from 'vue-property-decorator'
import BaseMixin from '@/components/mixins/base'
import LoginDialogHeader from '@/components/dialogs/LoginDialogHeader.vue'
import LoginForm from '@/components/dialogs/LoginForm.vue'
import { MoonrakerAuthLoginRequest, MoonrakerAuthSource } from '@/store/socket/types'

@Component({
    components: { LoginDialogHeader, LoginForm },
})
export default class TheLoginDialog extends Mixins(BaseMixin) {
    // Moonraker does not report if any user exists, so without this hint an untrusted client could be stuck here
    get showUntrustedHint(): boolean {
        const { loginRequired, isTrustedClient } = this.$store.state.socket

        return !loginRequired && !isTrustedClient
    }

    get availableSources(): MoonrakerAuthSource[] {
        return this.$store.state.socket.availableAuthSources ?? ['moonraker']
    }

    get defaultSource(): MoonrakerAuthSource {
        return this.$store.state.socket.defaultAuthSource ?? 'moonraker'
    }

    async login(request: MoonrakerAuthLoginRequest): Promise<void> {
        await this.$store.dispatch('socket/login', request)
        this.$socket.reconnect()
    }
}
</script>
