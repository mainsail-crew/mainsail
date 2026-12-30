<template>
    <v-btn :href="href" class="primary--text logfile-btn" @click.prevent="downloadLog">
        <v-icon class="mr-2">{{ mdiDownload }}</v-icon>
        {{ name }}
    </v-btn>
</template>

<script lang="ts">
import { Component, Mixins, Prop } from 'vue-property-decorator'
import BaseMixin from '@/components/mixins/base'
import { mdiDownload } from '@mdi/js'

@Component
export default class LogfilesPanel extends Mixins(BaseMixin) {
    mdiDownload = mdiDownload

    @Prop({ type: String, required: true }) readonly name!: string

    get path() {
        const filename = this.name + '.log'
        if (['klippy', 'moonraker'].includes(this.name)) return filename

        return `logs/${filename}`
    }

    get href() {
        return `${this.apiUrl}/server/files/${this.path}`
    }

    downloadLog() {
        this.$store.dispatch('files/downloadFile', this.path)
    }
}
</script>

<style scoped>
.logfile-btn {
    width: 100%;
    min-width: 0 !important;
}
</style>
