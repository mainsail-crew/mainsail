<template>
    <v-card-text>
        <v-row>
            <v-col class="text-center">
                <v-btn :loading="loading" color="primary" @click="refresh">{{ $t('DevicesDialog.Refresh') }}</v-btn>
            </v-col>
        </v-row>
        <v-row v-if="filteredDevices.length" class="mt-0">
            <v-col>
                <devices-dialog-usb-device
                    v-for="device in filteredDevices"
                    :key="device.usb_location"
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
import type { UsbDevice } from '@/types/moonraker/MachineRPC'

@Component
export default class DevicesDialogUsb extends Mixins(BaseMixin) {
    devices: UsbDevice[] = []
    loading = false
    loaded = false

    @Prop({ type: Boolean, default: false }) readonly hideSystemEntries!: boolean

    get filteredDevices() {
        if (!this.hideSystemEntries) return this.devices

        return this.devices.filter((device) => device.class !== 'Hub')
    }

    async refresh() {
        this.loading = true

        try {
            const { usb_devices } = await this.$socket.request('machine.peripherals.usb')
            this.devices = usb_devices
            this.loaded = true
        } catch (e) {
            window.console.error('[DevicesDialogUsb] Failed to load the devices', e)
            this.$toast.error((e as Error).message)
        } finally {
            this.loading = false
        }
    }
}
</script>

<style scoped></style>
