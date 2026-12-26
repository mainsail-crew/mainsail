<template>
    <v-dialog :value="application !== ''" persistent max-width="800" :fullscreen="isMobile">
        <panel
            card-class="update-dialog"
            :class="{ 'update-dialog--fullscreen': isMobile }"
            :icon="mdiUpdate"
            :title="title"
            :loading="!complete"
            :collapsible="false"
            :margin-bottom="false">
            <v-card-text class="pa-0">
                <div ref="terminal" class="terminal px-4 py-3">
                    <div v-if="messages.length === 0">{{ $t('App.UpdateDialog.Empty') }}</div>
                    <the-update-dialog-entry v-for="(message, index) in messages" :key="index" :entry="message" />
                </div>
            </v-card-text>
            <v-card-actions class="justify-center py-3">
                <v-btn text :disabled="!complete" color="primary" @click="close">
                    {{ $t('Buttons.Close') }}
                </v-btn>
            </v-card-actions>
        </panel>
    </v-dialog>
</template>

<script lang="ts">
import Component from 'vue-class-component'
import { Mixins, Ref, Watch } from 'vue-property-decorator'
import BaseMixin from '@/components/mixins/base'
import { ServerUpdateManagerStateMessage } from '@/store/server/updateManager/types'
import { mdiUpdate } from '@mdi/js'

/** About one line in px, so the log also follows if it isn't scrolled down exactly to the end */
const SCROLL_BOTTOM_TOLERANCE = 20

@Component
export default class TheUpdateDialog extends Mixins(BaseMixin) {
    mdiUpdate = mdiUpdate

    @Ref() readonly terminal!: HTMLDivElement | undefined

    get application() {
        return this.$store.state.server.updateManager.updateResponse.application ?? ''
    }

    get title() {
        if (this.application.startsWith('recover_')) {
            const software = this.application.substring('recover_'.length)
            if (this.complete) return this.$t('App.UpdateDialog.RecoveringDone', { software })

            return this.$t('App.UpdateDialog.Recovering', { software })
        }

        if (this.complete) return this.$t('App.UpdateDialog.UpdatingDone', { software: this.application })

        return this.$t('App.UpdateDialog.Updating', { software: this.application })
    }

    get messages(): ServerUpdateManagerStateMessage[] {
        return this.$store.state.server.updateManager.updateResponse.messages ?? []
    }

    get complete() {
        return this.$store.state.server.updateManager.updateResponse.complete ?? true
    }

    async close() {
        if (
            this.application !== null &&
            this.complete &&
            ['client', 'mainsail', 'full'].includes(this.application.toLowerCase())
        ) {
            window.location.reload()
            return
        }

        await this.$store.dispatch('server/updateManager/resetUpdateResponse')

        try {
            await this.$store.dispatch('server/updateManager/fetchStatus')
        } catch (e) {
            window.console.error('[TheUpdateDialog] Failed to load the update status', e)
        }
    }

    isAtBottom(): boolean {
        if (!this.terminal) return true

        const { scrollHeight, scrollTop, clientHeight } = this.terminal
        return scrollHeight - scrollTop - clientHeight <= SCROLL_BOTTOM_TOLERANCE
    }

    @Watch('messages')
    async messagesChanged() {
        // check the position before the new message is rendered, to not scroll away if the user has scrolled up
        const wasAtBottom = this.isAtBottom()
        await this.$nextTick()
        if (!wasAtBottom) return

        // the dialog renders its content lazily, so the element doesn't exist before the first update
        if (!this.terminal) return

        this.terminal.scrollTop = this.terminal.scrollHeight
    }
}
</script>

<style scoped>
.terminal {
    height: 350px;
    overflow-y: auto;
    background-color: #000;
    color: #e0e0e0;
    font-family: 'Roboto Mono', monospace;
    font-size: 0.8125rem;
    line-height: 1.5;
    scrollbar-color: #6b6b6b #000;
}

/* let the log fill the space between the toolbar and the close button */
.update-dialog--fullscreen,
.update-dialog--fullscreen ::v-deep > div:last-child {
    display: flex;
    flex-direction: column;
}

.update-dialog--fullscreen {
    height: 100%;
}

.update-dialog--fullscreen ::v-deep > .panel-toolbar {
    flex: none;
}

.update-dialog--fullscreen ::v-deep > div:last-child,
.update-dialog--fullscreen .v-card__text {
    flex: 1;
    min-height: 0;
}

.update-dialog--fullscreen .terminal {
    height: 100%;
}
</style>
