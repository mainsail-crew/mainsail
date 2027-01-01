<template>
    <v-dialog v-model="showDialog" max-width="400">
        <panel
            :title="$t('JobQueue.ChangeCount')"
            :icon="mdiCounter"
            card-class="jobqueue-change-count-dialog"
            :margin-bottom="false">
            <template #buttons>
                <v-btn icon tile @click="closeDialog">
                    <v-icon>{{ mdiCloseThick }}</v-icon>
                </v-btn>
            </template>

            <v-card-text>
                <v-text-field
                    ref="inputField"
                    v-model="count"
                    :label="$t('JobQueue.Count')"
                    required
                    :rules="countInputRules"
                    hide-spin-buttons
                    type="number"
                    @keyup.enter="update">
                    <template #append-outer>
                        <div class="_spin_button_group">
                            <v-btn class="mt-n3" icon plain small @click="count++">
                                <v-icon>{{ mdiChevronUp }}</v-icon>
                            </v-btn>
                            <v-btn :disabled="count <= 1" class="mb-n3" icon plain small @click="count--">
                                <v-icon>{{ mdiChevronDown }}</v-icon>
                            </v-btn>
                        </div>
                    </template>
                </v-text-field>
            </v-card-text>
            <v-card-actions>
                <v-spacer />
                <v-btn text @click="closeDialog">{{ $t('Buttons.Cancel') }}</v-btn>
                <v-btn color="primary" text @click="update">{{ $t('JobQueue.ChangeCount') }}</v-btn>
            </v-card-actions>
        </panel>
    </v-dialog>
</template>
<script lang="ts">
import { Component, Mixins, Prop, Ref, VModel, Watch } from 'vue-property-decorator'
import type { FocusableRef } from '@/types/vuetify'
import BaseMixin from '@/components/mixins/base'
import Panel from '@/components/ui/Panel.vue'
import { mdiCloseThick, mdiChevronUp, mdiChevronDown, mdiCounter } from '@mdi/js'
import { ServerJobQueueStateJob } from '@/store/server/jobQueue/types'

@Component({
    components: { Panel },
})
export default class JobqueueEntryChangeCountDialog extends Mixins(BaseMixin) {
    mdiCloseThick = mdiCloseThick
    mdiChevronUp = mdiChevronUp
    mdiChevronDown = mdiChevronDown
    mdiCounter = mdiCounter

    @VModel({ type: Boolean }) showDialog!: boolean
    @Prop({ type: Object, required: true }) readonly job!: ServerJobQueueStateJob
    @Ref() readonly inputField!: FocusableRef

    count = 1

    countInputRules = [
        (value: string) => !!value || this.$t('JobQueue.InvalidCountEmpty'),
        (value: string) => parseInt(value) > 0 || this.$t('JobQueue.InvalidCountGreaterZero'),
    ]

    async update() {
        // the text field sets the count as string
        const count = parseInt(String(this.count), 10)
        if (!(count > 0)) return

        this.closeDialog()

        try {
            await this.$store.dispatch('server/jobQueue/setJobCount', { job_id: this.job.job_id, count })
        } catch (e) {
            window.console.error('[JobqueueEntryChangeCountDialog] Failed to change the job count', e)
        }
    }

    closeDialog() {
        this.showDialog = false
    }

    @Watch('showDialog')
    onShowDialogChanged(newVal: boolean) {
        if (!newVal) return

        this.count = this.job.combinedIds.length + 1
        setTimeout(() => {
            this.inputField.focus()
        })
    }
}
</script>
