<template>
    <v-card-text class="py-3 bt-1">
        <settings-row :title="$t('Dialogs.StartPrint.Timelapse')" :dense="true">
            <v-switch v-model="timelapseEnabled" hide-details class="mt-0" />
        </settings-row>
    </v-card-text>
</template>

<script lang="ts">
import { Component, Mixins } from 'vue-property-decorator'
import BaseMixin from '@/components/mixins/base'

@Component
export default class StartPrintDialogTimelapse extends Mixins(BaseMixin) {
    get timelapseEnabled() {
        return this.$store.state.server.timelapse?.settings?.enabled ?? false
    }

    set timelapseEnabled(newVal: boolean) {
        this.saveEnabled(newVal)
    }

    async saveEnabled(enabled: boolean) {
        try {
            await this.$store.dispatch('server/timelapse/saveSettings', { enabled })
        } catch (e) {
            window.console.error('[StartPrintDialogTimelapse] Failed to save the timelapse settings', e)
        }
    }
}
</script>
