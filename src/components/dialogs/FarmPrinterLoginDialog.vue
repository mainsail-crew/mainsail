<template>
    <v-dialog v-model="showDialog" :width="400">
        <!-- v-if resets the form, so no password is left after the dialog was closed -->
        <v-card v-if="showDialog" class="farm-printer-login-dialog overflow-hidden">
            <login-dialog-header :title="$t('LoginDialog.Login')" :host="printerName" />
            <login-form
                :login="login"
                :available-sources="availableSources"
                :default-source="defaultSource"
                :show-untrusted-hint="showUntrustedHint"
                hide-help>
                <template #actions>
                    <v-btn text block class="mt-2" @click="showDialog = false">{{ $t('Buttons.Cancel') }}</v-btn>
                </template>
            </login-form>
        </v-card>
    </v-dialog>
</template>

<script lang="ts">
import { Component, Mixins, Prop, VModel } from 'vue-property-decorator'
import BaseMixin from '@/components/mixins/base'
import LoginDialogHeader from '@/components/dialogs/LoginDialogHeader.vue'
import LoginForm from '@/components/dialogs/LoginForm.vue'
import { MoonrakerAuthInfo, MoonrakerAuthLoginRequest, MoonrakerAuthSource } from '@/store/socket/types'

/** Login for one printer of the farm. The session of the current printer is not changed. */
@Component({
    components: { LoginDialogHeader, LoginForm },
})
export default class FarmPrinterLoginDialog extends Mixins(BaseMixin) {
    @VModel({ type: Boolean }) showDialog!: boolean
    @Prop({ type: String, required: true }) readonly printerId!: string

    get printerName(): string {
        return this.$store.getters['farm/printerName'](this.printerId)
    }

    get authInfo(): MoonrakerAuthInfo | null {
        return this.$store.state.farm?.[this.printerId]?.authInfo ?? null
    }

    get showUntrustedHint(): boolean {
        return this.authInfo !== null && !this.authInfo.login_required && !this.authInfo.trusted
    }

    get availableSources(): MoonrakerAuthSource[] {
        return this.authInfo?.available_sources ?? ['moonraker']
    }

    get defaultSource(): MoonrakerAuthSource {
        return this.authInfo?.default_source ?? 'moonraker'
    }

    async login(request: MoonrakerAuthLoginRequest): Promise<void> {
        await this.$store.dispatch(`farm/${this.printerId}/login`, request)
        this.showDialog = false
    }
}
</script>
