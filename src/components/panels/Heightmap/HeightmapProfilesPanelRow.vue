<template>
    <v-row class="rowProfile">
        <v-col class="pl-6">
            <span
                :class="{ 'font-weight-bold': is_active, currentMeshName: is_active, 'cursor-pointer': true }"
                @click="clickOnName">
                {{ name }}
            </span>
        </v-col>
        <v-col class="col-auto text-center d-flex align-center justify-center pr-6">
            <v-tooltip top color="rgba(0,0,0,0.8)">
                <template #activator="{ on, attrs }">
                    <small v-bind="attrs" v-on="on">{{ variance }}</small>
                </template>
                <span>
                    {{ $t('Heightmap.CurrentMesh.Max') }}: {{ max }}
                    <br />
                    {{ $t('Heightmap.CurrentMesh.Min') }}: {{ min }}
                </span>
            </v-tooltip>
        </v-col>
        <v-col class="col-auto py-0 d-flex flex-row align-center justify-end">
            <v-btn
                v-if="!is_active"
                text
                tile
                class="px-2 minwidth-0"
                :loading="isLoadingLoad"
                style="height: 48px; width: 48px"
                @click="loadProfile">
                <v-icon>{{ mdiProgressUpload }}</v-icon>
            </v-btn>
            <v-btn
                v-else
                text
                tile
                class="px-2 minwidth-0"
                :loading="isLoadingLoad"
                style="height: 48px; width: 48px"
                @click="showRename = true">
                <v-icon>{{ mdiPencil }}</v-icon>
            </v-btn>
            <v-btn
                text
                tile
                class="px-2 minwidth-0"
                style="height: 48px; width: 48px"
                :loading="isLoadingRemove"
                :title="$t('Heightmap.DeleteBedMeshProfile')"
                @click="showRemove = true">
                <v-icon>{{ mdiDelete }}</v-icon>
            </v-btn>
        </v-col>
        <confirmation-dialog
            v-model="showRemove"
            :icon="mdiGrid"
            :title="$t('Heightmap.BedMeshRemove')"
            :text="$t('Heightmap.DoYouReallyWantToDelete', { name })"
            :action-button-text="$t('Buttons.Delete')"
            :cancel-button-text="$t('Buttons.Cancel')"
            @action="removeProfile" />
        <heightmap-rename-profile-dialog v-model="showRename" :name="name" />
    </v-row>
</template>
<script lang="ts">
import { Component, Mixins, Prop } from 'vue-property-decorator'
import { mdiDelete, mdiGrid, mdiPencil, mdiProgressUpload } from '@mdi/js'
import BaseMixin from '@/components/mixins/base'
import type { BedMeshProfile } from '@/types/klipper/status'
import HeightmapRenameProfileDialog from '@/components/dialogs/HeightmapRenameProfileDialog.vue'
import ConfirmationDialog from '@/components/dialogs/ConfirmationDialog.vue'

@Component({
    components: { HeightmapRenameProfileDialog, ConfirmationDialog },
})
export default class HeightmapProfilesPanelRow extends Mixins(BaseMixin) {
    mdiDelete = mdiDelete
    mdiGrid = mdiGrid
    mdiPencil = mdiPencil
    mdiProgressUpload = mdiProgressUpload

    @Prop({ type: String, required: true }) readonly name!: string
    @Prop({ type: Object, required: true }) readonly profile!: BedMeshProfile

    showRemove = false
    showRename = false
    isLoadingLoad = false
    isLoadingRemove = false

    get points() {
        const points: number[] = []

        for (let i = 0; i < this.profile.points.length; i++) {
            for (let j = 0; j < this.profile.points[i].length; j++) {
                points.push(this.profile.points[i][j])
            }
        }

        return points
    }

    get min() {
        return Math.round(Math.min(...this.points) * 1000) / 1000
    }

    get max() {
        return Math.round(Math.max(...this.points) * 1000) / 1000
    }

    get variance() {
        return Math.abs(this.min - this.max).toFixed(3)
    }

    get is_active() {
        const currentProfile = this.$store.state.printer.bed_mesh?.profile_name ?? ''

        return currentProfile === this.name
    }

    clickOnName() {
        if (this.is_active) {
            this.showRename = true
            return
        }

        this.loadProfile()
    }

    async loadProfile(): Promise<void> {
        this.isLoadingLoad = true
        await this.$store.dispatch('printer/sendGcode', `BED_MESH_PROFILE LOAD="${this.name}"`)
        this.isLoadingLoad = false
    }

    async removeProfile(): Promise<void> {
        this.isLoadingRemove = true
        await this.$store.dispatch('printer/sendGcode', `BED_MESH_PROFILE REMOVE="${this.name}"`)
        this.isLoadingRemove = false
    }
}
</script>

<style scoped>
.currentMeshName {
    color: var(--v-primary-base);
}
</style>
