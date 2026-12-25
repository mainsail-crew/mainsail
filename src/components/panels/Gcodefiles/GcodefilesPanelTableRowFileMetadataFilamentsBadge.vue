<template>
    <v-tooltip :disabled="tooltipDisabled" top>
        <template #activator="{ on, attrs }">
            <div class="d-flex align-center mx-1" v-bind="attrs" v-on="on">
                <span v-if="label" class="mr-3 text-subtitle-1 font-weight-bold text-uppercase">{{ label }}</span>
                <div class="d-flex flex-column align-center">
                    <v-chip v-if="showChip" :color="filament.color" x-small :style="chipStyle" class="chip">
                        {{ weight }}
                    </v-chip>
                    <small class="type mt-1">{{ filament.type }}</small>
                </div>
            </div>
        </template>
        <template v-if="tooltipHeadline">
            <div class="font-weight-bold">{{ tooltipHeadline }}</div>
            <div class="text-pre-line">{{ tooltipText }}</div>
        </template>
        <span v-else>{{ filament.name }}</span>
    </v-tooltip>
</template>
<script lang="ts">
import { Component, Mixins, Prop } from 'vue-property-decorator'
import BaseMixin from '@/components/mixins/base'
import { FileStateGcodefileFilament } from '@/store/files/types'
import { filamentTextColor, filamentWeightFormat } from '@/plugins/helpers'

@Component
export default class GcodefilesPanelTableRowFileMetadataFilaments extends Mixins(BaseMixin) {
    @Prop({ type: Object, required: true }) readonly filament!: FileStateGcodefileFilament
    @Prop({ type: String, required: false, default: '' }) readonly label!: string
    @Prop({ type: Boolean, required: false, default: false }) readonly hideZeroWeight!: boolean
    @Prop({ type: Boolean, required: false, default: false }) readonly tooltipDisabled!: boolean
    @Prop({ type: String, required: false, default: '' }) readonly tooltipHeadline!: string
    @Prop({ type: String, required: false, default: '' }) readonly tooltipText!: string

    get weight(): string {
        const weight = this.filament.weight ?? 0
        if (this.hideZeroWeight && weight <= 0) return ''

        return filamentWeightFormat(weight)
    }

    get showChip(): boolean {
        return !!this.filament.color || this.weight !== ''
    }

    get fontColor() {
        return filamentTextColor(this.filament.color)
    }

    get chipStyle() {
        return {
            color: this.fontColor,
        }
    }
}
</script>

<style scoped>
.chip {
    font-size: 0.7rem;
    cursor: pointer;
}

.type {
    font-size: 0.7rem;
    line-height: 1;
}
</style>
