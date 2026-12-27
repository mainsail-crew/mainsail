<template>
    <v-card-text>
        <v-row>
            <v-col class="text-center">
                <v-btn :loading="loading" color="primary" @click="refresh">{{ $t('DevicesDialog.Refresh') }}</v-btn>
            </v-col>
        </v-row>
        <v-row v-if="libcameraDevices.length || filteredV4l2Devices.length" class="mt-0">
            <v-col>
                <devices-dialog-video-device-libcamera
                    v-for="(device, index) in filteredLibcameraDevices"
                    :key="`libcamera_${device.libcamera_id}_${index}`"
                    :device="device" />
                <devices-dialog-video-device-v4l2
                    v-for="(device, index) in filteredV4l2Devices"
                    :key="`v4l2_${device.hardware_bus}_${index}`"
                    :device="device" />
            </v-col>
        </v-row>
        <v-row v-else-if="loaded" class="mt-0">
            <v-col class="col-8 mx-auto">
                <p class="text-center text--disabled mb-0">{{ $t('DevicesDialog.NoDeviceFound') }}</p>
            </v-col>
        </v-row>
        <v-row v-else class="mt-0">
            <v-col class="col-8 mx-auto">
                <p class="text-center text--disabled mb-0">{{ $t('DevicesDialog.ClickRefresh') }}</p>
            </v-col>
        </v-row>
    </v-card-text>
</template>

<script lang="ts">
import { Component, Mixins, Prop } from 'vue-property-decorator'
import BaseMixin from '@/components/mixins/base'
import type { LibcameraDevice, V4l2Device } from '@/types/moonraker/MachineRPC'

@Component
export default class DevicesDialogVideo extends Mixins(BaseMixin) {
    v4l2Devices: V4l2Device[] = []
    libcameraDevices: LibcameraDevice[] = []
    loading = false
    loaded = false

    @Prop({ type: Boolean, default: false }) readonly hideSystemEntries!: boolean

    get filteredLibcameraDevices() {
        if (this.hideSystemEntries) {
            return this.libcameraDevices.filter((device) => !device.libcamera_id.includes('usb@'))
        }

        return this.libcameraDevices
    }

    get filteredV4l2Devices() {
        return this.v4l2Devices.filter((device) => {
            if (this.hideSystemEntries) {
                if (this.libcameraDevices.length === 0 && device.hardware_bus.endsWith('csi')) return true

                return !device.hardware_bus.startsWith('platform:')
            }

            return true
        })
    }

    async refresh() {
        this.loading = true

        try {
            const result = await this.$socket.request('machine.peripherals.video')
            this.v4l2Devices = result.v4l2_devices ?? []
            this.libcameraDevices = result.libcamera_devices ?? []
            this.loaded = true
        } catch (e) {
            window.console.error('[DevicesDialogVideo] Failed to load the devices', e)
            this.$toast.error((e as Error).message)
        } finally {
            this.loading = false
        }
    }
}
</script>

<style scoped></style>
