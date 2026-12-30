<template>
    <overlay-scrollbars style="max-height: 400px; overflow-x: hidden">
        <v-card-text>
            <v-row>
                <v-col class="text-center">
                    <v-btn :loading="loading" color="primary" @click="refresh">{{ $t('DevicesDialog.Refresh') }}</v-btn>
                </v-col>
            </v-row>
            <v-row v-if="devices.length" class="mt-0">
                <v-col>
                    <devices-dialog-can-device v-for="device in devices" :key="device.uuid" :device="device" />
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
            <v-row v-if="devices.length === 0">
                <v-col>
                    <v-alert dense outlined type="info" :icon="mdiInformationVariantCircle">
                        {{ $t('DevicesDialog.CanBusInfo') }}
                        <v-row class="my-0">
                            <v-col class="text-center">
                                <v-btn
                                    href="https://docs.mainsail.xyz/overview/features/query-devices#can-devices"
                                    color="info"
                                    outlined
                                    text
                                    small>
                                    {{ $t('DevicesDialog.OpenGuide') }}
                                </v-btn>
                            </v-col>
                        </v-row>
                    </v-alert>
                </v-col>
            </v-row>
        </v-card-text>
    </overlay-scrollbars>
</template>

<script lang="ts">
import { Component, Mixins, Prop } from 'vue-property-decorator'
import BaseMixin from '@/components/mixins/base'
import DevicesDialogCanDevice from '@/components/dialogs/DevicesDialogCanDevice.vue'
import { mdiInformationVariantCircle } from '@mdi/js'
import type { CanDevice } from '@/types/moonraker/MachineRPC'

@Component({
    components: { DevicesDialogCanDevice },
})
export default class DevicesDialogCan extends Mixins(BaseMixin) {
    mdiInformationVariantCircle = mdiInformationVariantCircle

    devices: CanDevice[] = []
    loading = false
    loaded = false

    @Prop({ type: String, required: true }) readonly name!: string
    @Prop({ type: Boolean, default: false }) readonly hideSystemEntries!: boolean

    async refresh() {
        this.loading = true

        try {
            const { can_uuids } = await this.$socket.request('machine.peripherals.canbus', { interface: this.name })
            this.devices = can_uuids
            this.loaded = true
        } catch (e) {
            window.console.error('[DevicesDialogCan] Failed to load the devices', e)
            this.$toast.error((e as Error).message)
        } finally {
            this.loading = false
        }
    }
}
</script>

<style scoped></style>
