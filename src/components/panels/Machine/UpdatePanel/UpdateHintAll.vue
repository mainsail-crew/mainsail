<template>
    <v-dialog v-model="showDialog" persistent max-width="600">
        <panel
            :title="$t('Machine.UpdatePanel.AreYouSure')"
            :icon="mdiProgressQuestion"
            :margin-bottom="false"
            card-class="machine-update-hint-dialog">
            <template #buttons>
                <v-btn icon tile @click="closeDialog">
                    <v-icon>{{ mdiCloseThick }}</v-icon>
                </v-btn>
            </template>
            <v-card-text>
                <v-row>
                    <v-col>
                        <update-hint-alert
                            v-for="software of updatableSoftware"
                            :key="software.name"
                            :repo="software"
                            :bool-title="true"
                            @open-commit-history="openCommitHistory(software)" />
                        <div>
                            <v-checkbox
                                v-model="checkboxUpdateQuestion"
                                :label="$t('Machine.UpdatePanel.IUnderstandTheRisks')"
                                hide-details />
                        </div>
                    </v-col>
                </v-row>
            </v-card-text>
            <v-divider />
            <v-card-actions>
                <v-spacer />
                <v-btn text @click="closeDialog">{{ $t('Machine.UpdatePanel.Abort') }}</v-btn>
                <v-btn text color="primary" :disabled="!checkboxUpdateQuestion" @click="updateAll">
                    {{ $t('Machine.UpdatePanel.StartUpdate') }}
                </v-btn>
            </v-card-actions>
        </panel>
        <git-commits-list v-model="boolShowCommitHistory" :repo="showCommitsRepo" />
    </v-dialog>
</template>

<script lang="ts">
import { Component, Mixins, VModel } from 'vue-property-decorator'
import BaseMixin from '@/components/mixins/base'
import type {
    ServerUpdateManagerStateGitRepo,
    ServerUpdateManagerStateSoftware,
} from '@/store/server/updateManager/types'
import { mdiProgressQuestion, mdiCloseThick } from '@mdi/js'
import Panel from '@/components/ui/Panel.vue'
import GitCommitsListDay from '@/components/panels/Machine/UpdatePanel/GitCommitsListDay.vue'
import UpdateHintAlert from '@/components/panels/Machine/UpdatePanel/UpdateHintAlert.vue'

@Component({
    components: { GitCommitsListDay, Panel, UpdateHintAlert },
})
export default class UpdateHintAll extends Mixins(BaseMixin) {
    mdiCloseThick = mdiCloseThick
    mdiProgressQuestion = mdiProgressQuestion

    checkboxUpdateQuestion = false
    boolShowCommitHistory = false
    showCommitsRepo: ServerUpdateManagerStateGitRepo | null = null

    @VModel({ type: Boolean }) showDialog!: boolean

    get updatableSoftware(): ServerUpdateManagerStateSoftware[] {
        return this.$store.getters['server/updateManager/updatableSoftware']
    }

    openCommitHistory(software: ServerUpdateManagerStateSoftware) {
        // only git repos have a commit history
        if (software.configured_type !== 'git_repo') return

        this.showCommitsRepo = software
        this.boolShowCommitHistory = true
    }

    closeDialog() {
        this.showDialog = false
    }

    updateAll() {
        this.$emit('update-all')

        // the risks have to be confirmed again for the next update
        this.checkboxUpdateQuestion = false
        this.closeDialog()
    }
}
</script>
