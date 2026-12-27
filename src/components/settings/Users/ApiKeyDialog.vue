<template>
    <v-dialog v-model="showDialog" width="400" :fullscreen="isMobile">
        <panel
            card-class="api-key-dialog"
            :icon="mdiKeyVariant"
            :title="$t('Settings.UsersTab.ApiKey')"
            :margin-bottom="false">
            <template #buttons>
                <v-btn icon tile @click="close">
                    <v-icon>{{ mdiCloseThick }}</v-icon>
                </v-btn>
            </template>
            <v-card-text>
                <v-alert v-if="errorMessage" type="error" text dense>{{ errorMessage }}</v-alert>
                <v-progress-linear v-if="loading" indeterminate />
                <template v-if="apiKey">
                    <textfield-with-copy
                        class="mt-2"
                        :label="$t('Settings.UsersTab.ApiKey').toString()"
                        :value="apiKey" />
                    <qr-code class="mt-4 mx-auto" :value="apiKey" :aria-label="$t('Settings.UsersTab.ApiKeyQrCode')" />
                </template>
            </v-card-text>
            <v-card-actions>
                <v-spacer />
                <v-btn text color="primary" :disabled="loading" @click="showConfirmation = true">
                    {{ $t('Settings.UsersTab.CreateApiKey') }}
                </v-btn>
            </v-card-actions>
        </panel>
        <confirmation-dialog
            v-model="showConfirmation"
            :title="$t('Settings.UsersTab.CreateApiKey').toString()"
            :text="$t('Settings.UsersTab.CreateApiKeyQuestion').toString()"
            :action-button-text="$t('Settings.UsersTab.CreateApiKey').toString()"
            @action="createApiKey" />
    </v-dialog>
</template>

<script lang="ts">
import { Component, Mixins, VModel, Watch } from 'vue-property-decorator'
import BaseMixin from '@/components/mixins/base'
import ConfirmationDialog from '@/components/dialogs/ConfirmationDialog.vue'
import TextfieldWithCopy from '@/components/inputs/TextfieldWithCopy.vue'
import Panel from '@/components/ui/Panel.vue'
import QrCode from '@/components/ui/QrCode.vue'
import { isJsonRpcError } from '@/types/moonraker'
import { mdiCloseThick, mdiKeyVariant } from '@mdi/js'

@Component({
    components: { ConfirmationDialog, Panel, QrCode, TextfieldWithCopy },
})
export default class ApiKeyDialog extends Mixins(BaseMixin) {
    mdiCloseThick = mdiCloseThick
    mdiKeyVariant = mdiKeyVariant

    @VModel({ type: Boolean }) showDialog!: boolean

    apiKey = ''
    loading = false
    errorMessage = ''
    showConfirmation = false

    @Watch('showDialog', { immediate: true })
    onShowDialogChanged(isOpen: boolean) {
        // another client could have created a new key, so load it every time
        this.apiKey = ''
        if (isOpen) this.loadApiKey()
    }

    async loadApiKey() {
        await this.requestApiKey('access.get_api_key')
    }

    async createApiKey() {
        await this.requestApiKey('access.post_api_key')
    }

    async requestApiKey(method: 'access.get_api_key' | 'access.post_api_key') {
        this.loading = true
        this.errorMessage = ''

        try {
            this.apiKey = await this.$socket.request(method)
        } catch (error) {
            window.console.error(`[ApiKeyDialog] ${method} failed`, error)
            this.errorMessage = isJsonRpcError(error)
                ? error.message
                : this.$t('Settings.UsersTab.RequestFailed').toString()
        } finally {
            this.loading = false
        }
    }

    close() {
        this.showDialog = false
    }
}
</script>
