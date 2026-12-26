<template>
    <v-dialog :value="true" persistent width="400">
        <panel
            :title="$t('LoginDialog.LoginRequired')"
            :icon="mdiLogin"
            card-class="the-login-required-dialog"
            :margin-bottom="false">
            <v-card-text>{{ $t('LoginDialog.LoginRequiredDescription') }}</v-card-text>
            <v-card-actions>
                <v-spacer />
                <v-btn text color="primary" @click="reload">{{ $t('LoginDialog.ReloadPage') }}</v-btn>
            </v-card-actions>
        </panel>
    </v-dialog>
</template>

<script lang="ts">
import { Component, Mixins } from 'vue-property-decorator'
import BaseMixin from '@/components/mixins/base'
import Panel from '@/components/ui/Panel.vue'
import { mdiLogin } from '@mdi/js'

@Component({
    components: { Panel },
})
export default class TheLoginRequiredDialog extends Mixins(BaseMixin) {
    mdiLogin = mdiLogin

    reload() {
        window.location.reload()
    }
}
</script>
