<template>
    <div>
        <v-row class="my-3">
            <v-col class="pl-6 pr-0 pt-0 pb-0 d-flex flex-column">
                <v-tooltip :disabled="tooltipDisabled" top>
                    <template #activator="{ on, attr }">
                        <span class="d-flex align-center justify-center" v-bind="attr" v-on="on">
                            <afc-filament-reel
                                :percent="spoolPercent"
                                :colors="spoolColors"
                                :multi-color-direction="spoolMultiColorDirection"
                                class="filamentSpool cursor-pointer"
                                @click-spool="onFilamentClick" />
                        </span>
                    </template>
                    <span>
                        <div v-if="spoolFilamentHeadline" class="font-weight-bold">{{ spoolFilamentHeadline }}</div>
                        <div v-if="spoolFilamentName">{{ spoolFilamentName }}</div>
                        <div v-if="hasMaterialDetails">{{ spoolMaterialDetails }}</div>
                        <div v-if="spoolWeightsOutput !== undefined">{{ spoolWeightsOutput }}</div>
                    </span>
                </v-tooltip>
                <spoolman-change-spool-dialog v-if="afcExistsSpoolman" v-model="showSpoolmanDialog" :afc-lane="name" />
                <afc-unit-lane-filament-dialog v-model="showFilamentDialog" :name="name" />
            </v-col>
            <v-col class="pr-6 pl-2 pt-0 pb-0 d-flex flex-column justify-space-between align-end">
                <v-btn v-if="afcShowLaneInfinite" x-small @click="showInfintiyDialog = true">
                    <v-icon v-if="runoutLane === 'NONE'" color="error" small>{{ afcIconInfintiy }}</v-icon>
                    <template v-else>{{ runoutLane }}</template>
                </v-btn>
                <afc-unit-lane-infinite-dialog v-model="showInfintiyDialog" :name="name" />
                <span class="font-weight-bold">{{ spoolMaterialOutput }}</span>
                <span class="text--disabled">{{ spoolRemainingWeightOutput }}</span>
                <v-tooltip v-if="hasTd" top>
                    <template #activator="{ on, attr }">
                        <span class="d-flex align-center justify-center text--disabled" v-bind="attr" v-on="on">
                            TD: {{ tdValue }}
                        </span>
                    </template>
                    <span>{{ $t('Panels.AfcPanel.Color') }}: #{{ tdColor }}</span>
                </v-tooltip>
            </v-col>
        </v-row>
        <v-row v-if="afcShowFilamentName" class="mb-0 mt-n3">
            <v-col class="px-6 pt-1">
                <div class="position-relative pb-4">
                    <a
                        v-if="spoolUrl"
                        :href="spoolUrl"
                        target="_blank"
                        rel="noopener noreferrer"
                        class="position-absolute text-truncate text-truncate-element text-center text-decoration-none filament-link">
                        {{ spoolFilamentName }}
                    </a>
                    <span v-else class="position-absolute text-truncate text-truncate-element text-center">
                        {{ spoolFilamentName }}
                    </span>
                </div>
            </v-col>
        </v-row>
    </div>
</template>
<script lang="ts">
import { Component, Mixins, Prop } from 'vue-property-decorator'
import BaseMixin from '@/components/mixins/base'
import AfcMixin from '@/components/mixins/afc'
import { SpoolmanMultiColorDirection, SpoolmanSpool } from '@/types/spoolman'
import { afcIconInfintiy } from '@/plugins/afcIcons'
import AfcUnitLaneInfiniteDialog from '@/components/dialogs/AfcUnitLaneInfiniteDialog.vue'
import AfcUnitLaneFilamentDialog from '@/components/dialogs/AfcUnitLaneFilamentDialog.vue'

@Component({
    components: {
        AfcUnitLaneFilamentDialog,
        AfcUnitLaneInfiniteDialog,
    },
})
export default class AfcPanelUnitLaneBody extends Mixins(BaseMixin, AfcMixin) {
    afcIconInfintiy = afcIconInfintiy

    @Prop({ type: String, required: true }) readonly name!: string

    showInfintiyDialog = false
    showSpoolmanDialog = false
    showFilamentDialog = false

    get lane() {
        return this.getAfcLaneObject(this.name)
    }

    get runoutLane() {
        return this.lane.runout_lane ?? 'NONE'
    }

    get spoolId(): number {
        return Number(this.lane.spool_id || '0')
    }

    get tooltipDisabled(): boolean {
        if (this.spoolId !== 0) return false

        // the weight does not count, because AFC also reports one for lanes without filament data
        return !this.spoolFilamentVendor && !this.spoolFilamentName && !this.hasMaterialDetails
    }

    get spool(): SpoolmanSpool | null {
        return this.getAfcSpool(this.spoolId)
    }

    get spoolFilamentHeadline(): string {
        const array: string[] = []
        if (this.spoolId !== 0) array.push(`#${this.spoolId}`)
        if (this.spoolFilamentVendor) array.push(this.spoolFilamentVendor)

        return array.join(' | ')
    }

    get showTd1Color(): boolean {
        return this.$store.state.gui.view.afc?.showTd1Color ?? false
    }

    get spoolColors(): string[] {
        // a TD-1 reading is a single measured color, so it replaces the filament colors
        if (this.hasTd && this.showTd1Color) return [this.getAfcLaneColor(this.name, this.spool)]

        const spoolmanHexes = this.spool?.filament?.multi_color_hexes
        if (spoolmanHexes) return spoolmanHexes.split(',')

        // a linked spool wins over the lane: the lane's colors only count without one
        if (!this.spool && this.lane.multi_color_hexes?.length) return this.lane.multi_color_hexes

        return [this.getAfcLaneColor(this.name, this.spool) || '#000000']
    }

    get spoolMultiColorDirection(): SpoolmanMultiColorDirection | undefined {
        // take the direction from the same source as the colors
        if (this.spool?.filament?.multi_color_hexes) return this.spool.filament.multi_color_direction

        // AFC reports the lane's color mode as 'gradient' or 'coaxial'
        if (this.lane.color_mode === 'coaxial') return 'coaxial'
        if (this.lane.color_mode === 'gradient') return 'longitudinal'

        return undefined
    }

    get spoolRemainingWeight(): number | undefined {
        return this.spool?.remaining_weight ?? this.lane.weight ?? undefined
    }

    get spoolRemainingWeightOutput(): string {
        if (this.spoolRemainingWeight === undefined) return '--'

        return `${Math.round(this.spoolRemainingWeight)}g`
    }

    get spoolFullWeight(): number {
        return this.getAfcLaneFullWeight(this.name, this.spool)
    }

    get spoolWeightsOutput(): string | undefined {
        return this.buildAfcWeightsOutput(this.spoolRemainingWeight, this.spoolUsedWeight)
    }

    get spoolPercent(): number {
        return this.getAfcSpoolPercent(this.spoolRemainingWeight, this.spoolFullWeight)
    }

    get spoolMaterial(): string {
        return this.spool?.filament?.material ?? this.lane.material ?? ''
    }

    get spoolMaterialOutput(): string {
        return this.spoolMaterial || '--'
    }

    get hasMaterialDetails(): boolean {
        return !!this.spoolMaterial || this.spoolExtruderTemp !== undefined || this.spoolBedTemp !== undefined
    }

    get spoolMaterialDetails(): string {
        return this.buildAfcMaterialDetails(this.spoolMaterial, this.spoolExtruderTemp, this.spoolBedTemp)
    }

    get spoolFilamentVendor(): string | undefined {
        return this.spool?.filament?.vendor?.name || this.lane.spool_vendor || undefined
    }

    get spoolFilamentName(): string {
        return this.spool?.filament?.name || this.lane.filament_name || ''
    }

    get spoolUrl(): string | undefined {
        return this.getAfcSpoolUrl(this.spoolId)
    }

    get spoolExtruderTemp(): number | undefined {
        return this.spool?.filament?.settings_extruder_temp ?? this.lane.extruder_temp ?? undefined
    }

    get spoolBedTemp(): number | undefined {
        return this.spool?.filament?.settings_bed_temp ?? this.lane.bed_temp ?? undefined
    }

    get spoolUsedWeight(): number | undefined {
        return this.spool?.used_weight
    }

    get hasTd() {
        return (this.lane?.td1_td || null) !== null
    }

    get tdValue() {
        return this.lane?.td1_td || '--'
    }

    get tdColor() {
        return this.lane?.td1_color || '------'
    }

    onFilamentClick() {
        if (this.afcExistsSpoolman) {
            this.showSpoolmanDialog = true
            return
        }

        this.showFilamentDialog = true
    }
}
</script>

<style scoped>
.filamentSpool {
    max-width: 38px;
}

.text-truncate-element {
    left: 0;
    right: 0;
}

.filament-link {
    color: inherit !important;
    cursor: pointer;
}

.filament-link:hover,
.filament-link:focus {
    text-decoration: underline !important;
}
</style>
