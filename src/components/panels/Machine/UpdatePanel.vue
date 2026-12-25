<template>
    <div>
        <panel
            v-if="enableUpdateManager"
            :title="$t('Machine.UpdatePanel.UpdateManager')"
            :icon="mdiUpdate"
            card-class="machine-update-panel"
            :collapsible="true">
            <template #buttons>
                <v-tooltip top>
                    <template #activator="{ on, attrs }">
                        <v-btn
                            icon
                            tile
                            color="primary"
                            :ripple="true"
                            :loading="isRefreshing"
                            :disabled="['printing', 'paused'].includes(printer_state)"
                            v-bind="attrs"
                            @click="btnSync"
                            v-on="on">
                            <v-icon>{{ mdiRefresh }}</v-icon>
                        </v-btn>
                    </template>
                    <span>{{ $t('Machine.UpdatePanel.CheckForUpdates') }}</span>
                </v-tooltip>
            </template>
            <v-card-text class="px-0 py-0 update-manager-list">
                <template v-if="checkInitState">
                    <template v-for="(software, index) in sortedSoftware">
                        <v-divider v-if="index" :key="'divider_' + software.name" class="my-0" />
                        <update-panel-entry :key="software.name" :repo="software" />
                    </template>
                    <template v-if="hasSystemUpdater">
                        <v-divider v-if="sortedSoftware.length" class="my-0" />
                        <update-panel-entry-system />
                    </template>
                    <template v-if="showUpdateAll">
                        <v-divider class="mb-0 mt-2 border-top-2" />
                        <update-panel-entry-all />
                    </template>
                </template>
                <template v-else>
                    <v-row class="mt-0 mb-0">
                        <v-col class="px-6">
                            <v-alert class="mb-0" text dense type="info" border="left">
                                {{ $t('Machine.UpdatePanel.InitUpdateManager') }}
                            </v-alert>
                        </v-col>
                    </v-row>
                </template>
            </v-card-text>
        </panel>
    </div>
</template>

<script lang="ts">
import { Component, Mixins } from 'vue-property-decorator'
import BaseMixin from '@/components/mixins/base'
import Panel from '@/components/ui/Panel.vue'
import UpdatePanelEntry from '@/components/panels/Machine/UpdatePanel/Entry.vue'
import UpdatePanelEntrySystem from '@/components/panels/Machine/UpdatePanel/EntrySystem.vue'
import UpdatePanelEntryAll from '@/components/panels/Machine/UpdatePanel/EntryAll.vue'
import { mdiRefresh, mdiInformation, mdiCloseThick, mdiUpdate } from '@mdi/js'
import type { ServerUpdateManagerStateSoftware } from '@/store/server/updateManager/types'

@Component({
    components: { Panel, UpdatePanelEntry, UpdatePanelEntrySystem, UpdatePanelEntryAll },
})
export default class UpdatePanel extends Mixins(BaseMixin) {
    mdiRefresh = mdiRefresh
    mdiInformation = mdiInformation
    mdiCloseThick = mdiCloseThick
    mdiUpdate = mdiUpdate

    isRefreshing = false

    get enableUpdateManager() {
        return this.$store.state.server.components.includes('update_manager')
    }

    get sortedSoftware(): ServerUpdateManagerStateSoftware[] {
        return this.$store.getters['server/updateManager/sortedSoftware']
    }

    get updatableSoftware(): ServerUpdateManagerStateSoftware[] {
        return this.$store.getters['server/updateManager/updatableSoftware']
    }

    get hasSystemUpdater(): boolean {
        return this.$store.getters['server/updateManager/hasSystemUpdater']
    }

    get systemPackagesCount(): number {
        return this.$store.state.server.updateManager?.system?.package_count ?? 0
    }

    /** Moonraker reports `?` as remote version as long as the remote version is unknown */
    get checkInitState(): boolean {
        return this.sortedSoftware.some((software) => software.remote_version !== '?')
    }

    get showUpdateAll(): boolean {
        const systemUpdates = this.systemPackagesCount > 0 ? 1 : 0

        return this.updatableSoftware.length + systemUpdates > 1
    }

    async btnSync() {
        this.isRefreshing = true

        try {
            await this.$store.dispatch('server/updateManager/refresh')
        } catch (e) {
            window.console.error('[UpdatePanel] Failed to refresh the update status', e)
            this.$toast.error((e as Error).message)
        } finally {
            this.isRefreshing = false
        }
    }
}
</script>

<style scoped>
::v-deep .update-manager-list > div:last-child > div.row {
    padding-bottom: 0 !important;
}
</style>
