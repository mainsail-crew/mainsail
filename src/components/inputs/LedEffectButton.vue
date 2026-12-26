<template>
    <v-btn
        :color="buttonColor"
        :loading="isLoading"
        :disabled="printerIsPrintingOnly"
        class="text-uppercase"
        small
        @click="toggleEffect">
        {{ name }}
    </v-btn>
</template>

<script lang="ts">
import { Component, Mixins, Prop } from 'vue-property-decorator'
import BaseMixin from '@/components/mixins/base'

interface LedEffectState {
    enabled: boolean
}

@Component
export default class LedEffectButton extends Mixins(BaseMixin) {
    @Prop({ type: String, required: true }) readonly name!: string

    isLoading = false

    get ledEffectState(): LedEffectState | undefined {
        return this.$store.state.printer[`led_effect ${this.name}`] as LedEffectState | undefined
    }

    get isEnabled() {
        return this.ledEffectState?.enabled ?? false
    }

    get buttonColor() {
        return this.isEnabled ? 'success' : 'primary'
    }

    async toggleEffect() {
        let command = `SET_LED_EFFECT EFFECT="${this.name}"`
        if (this.isEnabled) command += ' STOP=1'

        this.isLoading = true
        await this.$store.dispatch('printer/sendGcode', command)
        this.isLoading = false
    }
}
</script>
