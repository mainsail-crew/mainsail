<template>
    <v-dialog :value="true" persistent :width="400">
        <v-card class="the-login-required-dialog overflow-hidden">
            <login-dialog-header :title="$t('LoginDialog.LoginRequired')" />
            <v-card-text class="pa-6">
                <p class="mb-0">{{ $t('LoginDialog.LoginRequiredDescription') }}</p>
                <v-btn color="primary" block x-large class="mt-6" @click="reload">
                    {{ $t('LoginDialog.ReloadPage') }}
                </v-btn>
            </v-card-text>
        </v-card>
    </v-dialog>
</template>

<script lang="ts">
import { Component, Mixins } from 'vue-property-decorator'
import BaseMixin from '@/components/mixins/base'
import LoginDialogHeader from '@/components/dialogs/LoginDialogHeader.vue'

@Component({
    components: { LoginDialogHeader },
})
export default class TheLoginRequiredDialog extends Mixins(BaseMixin) {
    reload() {
        window.location.reload()
    }
}
</script>
