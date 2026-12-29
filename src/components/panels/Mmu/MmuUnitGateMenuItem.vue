<template>
    <v-list-item class="mmu-unit-gate-menu-item">
        <v-btn small class="w-100" :disabled="item.disabled" :loading="isLoading" @click="runMenuItem">
            <v-icon left>{{ item.icon }}</v-icon>
            {{ item.label }}
        </v-btn>
    </v-list-item>
</template>

<script lang="ts">
import { Component, Mixins, Prop } from 'vue-property-decorator'
import BaseMixin from '@/components/mixins/base'
import MmuMixin, { MmuUnitGateContextMenuItem } from '@/components/mixins/mmu'

@Component
export default class MmuUnitGateMenuItem extends Mixins(BaseMixin, MmuMixin) {
    @Prop({ type: Object, required: true }) readonly item!: MmuUnitGateContextMenuItem
    @Prop({ type: Number, required: true }) readonly gateIndex!: number

    get isLoading(): boolean {
        return this.item.loading !== '' && this.loadings.includes(this.item.loading)
    }

    runMenuItem() {
        if (this.item.disabled) return

        this.$emit('close-context-menu')

        if (this.item.action.kind === 'gcode' && 'command' in this.item.action) {
            if (!this.canSend) return

            const gcode = this.item.action.command
            if (this.item.loading === '') this.doSend(gcode)
            else this.doSendWithSharedLoading(gcode, this.item.loading)
            return
        }

        if (this.item.action.kind === 'call' && 'fn' in this.item.action) {
            this.item.action.fn(this.gateIndex)
            return
        }
    }
}
</script>

<style scoped>
.v-list-item.mmu-unit-gate-menu-item {
    min-height: 32px;
}
</style>
