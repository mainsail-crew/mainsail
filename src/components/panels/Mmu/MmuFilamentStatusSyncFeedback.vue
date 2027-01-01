<template>
    <g v-if="hasSyncFeedback">
        <use
            xlink:href="#sync-feedback-buffer-piston"
            :style="{
                transform: `translate(232px, ${syncFeedbackPistonPos}px)`,
                transition: 'transform 250ms ease',
            }" />
        <use xlink:href="#sync-feedback-buffer-box" transform="translate(232, 212)" />
        <g v-if="syncFeedbackActive">
            <transition name="fade">
                <g v-if="syncFeedbackState === 'neutral'" key="neutral">
                    <text x="298" y="240">{{ $t('Panels.MmuPanel.SyncFeedback.Neutral') }}</text>
                    <use xlink:href="#sync-feedback" transform="translate(296, 247.5) scale(1.0,-1.0) rotate(90)" />
                </g>
                <g v-else-if="syncFeedbackState === 'tension'" key="tension">
                    <text x="298" y="240">{{ $t('Panels.MmuPanel.SyncFeedback.Tension') }}</text>
                    <use xlink:href="#sync-feedback" transform="translate(272, 199) scale(1.2)" />
                    <use xlink:href="#sync-feedback" transform="translate(272, 271) scale(1.2,-1.2)" />
                </g>
                <g v-else-if="syncFeedbackState === 'compressed'" key="compression">
                    <text x="298" y="240">{{ $t('Panels.MmuPanel.SyncFeedback.Compression') }}</text>
                    <use xlink:href="#sync-feedback" transform="translate(272, 235) scale(1.2)" />
                    <use xlink:href="#sync-feedback" transform="translate(272, 235) scale(1.2,-1.2)" />
                </g>
            </transition>
        </g>
    </g>
</template>

<script lang="ts">
import { Component, Mixins } from 'vue-property-decorator'
import BaseMixin from '@/components/mixins/base'
import MmuMixin, { FILAMENT_POS_END_BOWDEN } from '@/components/mixins/mmu'

@Component
export default class MmuFilamentStatusSyncFeedback extends Mixins(BaseMixin, MmuMixin) {
    get syncFeedbackActive(): boolean {
        const enabled = this.mmu?.sync_feedback_enabled ?? false
        const loaded = this.mmuFilamentPos >= FILAMENT_POS_END_BOWDEN
        return this.hasSyncFeedback && enabled && loaded
    }

    get syncFeedbackBiasModelled() {
        return this.mmu?.sync_feedback_bias_modelled ?? 0.0
    }

    get syncFeedbackPistonPos(): number {
        return this.syncFeedbackBiasModelled * 12 + 234
    }

    get syncFeedbackState() {
        return this.mmu?.sync_feedback_state ?? ''
    }
}
</script>

<style scoped>
text {
    fill: currentColor;
}
</style>
