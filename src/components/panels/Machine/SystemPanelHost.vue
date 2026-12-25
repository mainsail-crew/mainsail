<template>
    <div v-if="hostStats">
        <v-row class="py-0 pr-4">
            <v-col class="pl-6">
                <strong style="cursor: pointer" @click="hostDetailsDialog = true">
                    {{ $t('Machine.SystemPanel.Host') }}
                </strong>
                <v-tooltip top>
                    <template #activator="{ on, attrs }">
                        <small v-if="hostStats.cpuName" class="ml-2" v-bind="attrs" v-on="on">({{ cpuName }})</small>
                    </template>
                    <span>{{ cpuDesc }}</span>
                </v-tooltip>
                <br />
                <div class="text-body-2">
                    <div v-if="hostStats.version">
                        {{ $t('Machine.SystemPanel.Values.Version', { version: hostStats.version }) }}
                    </div>
                    <div v-if="hostStats.os">
                        {{ $t('Machine.SystemPanel.Values.Os', { os: hostStats.os }) }}
                    </div>
                    <div v-if="releaseName && hostStats.release_info" class="text-no-wrap">
                        {{
                            $t('Machine.SystemPanel.Values.Distro', {
                                name: releaseName,
                                version_id: hostStats.release_info.version_id,
                            })
                        }}
                        <template v-if="hostStats.release_info.codename">
                            ({{ hostStats.release_info.codename }})
                        </template>
                    </div>
                    <div>
                        <span class="text-no-wrap">
                            {{ $t('Machine.SystemPanel.Values.Load', { load: hostStats.load }) }},
                        </span>
                        <span v-if="hostStats.memoryFormat" class="d-inline-block text-no-wrap">
                            {{ $t('Machine.SystemPanel.Values.Memory', { memory: hostStats.memoryFormat }) }}
                        </span>
                        <span class="text-no-wrap">
                            <template v-if="hostStats.tempSensor">
                                <template
                                    v-if="
                                        hostStats.tempSensor.measured_min_temp !== null &&
                                        hostStats.tempSensor.measured_max_temp !== null
                                    ">
                                    <v-tooltip top>
                                        <template #activator="{ on, attrs }">
                                            <span v-bind="attrs" v-on="on">
                                                ,
                                                {{
                                                    $t('Machine.SystemPanel.Values.Temp', {
                                                        temp: hostStats.tempSensor.temperature,
                                                    })
                                                }}
                                            </span>
                                        </template>
                                        <span>
                                            {{
                                                $t('Machine.SystemPanel.Values.TempMax', {
                                                    temp: hostStats.tempSensor.measured_max_temp,
                                                })
                                            }}
                                            <br />
                                            {{
                                                $t('Machine.SystemPanel.Values.TempMin', {
                                                    temp: hostStats.tempSensor.measured_min_temp,
                                                })
                                            }}
                                        </span>
                                    </v-tooltip>
                                </template>
                                <span v-else>
                                    ,
                                    {{
                                        $t('Machine.SystemPanel.Values.Temp', {
                                            temp: hostStats.tempSensor.temperature,
                                        })
                                    }}
                                </span>
                            </template>
                        </span>
                    </div>
                    <template v-if="networkInterfaces">
                        <div v-for="(interfaceStats, interfaceName) in networkInterfaces" :key="interfaceName">
                            <span class="text-no-wrap">
                                {{ interfaceName }}
                                <template v-if="interfaceStats.details">
                                    {{ getIpAddress(interfaceStats.details.ip_addresses) }}
                                </template>
                                :
                            </span>
                            <span class="text-no-wrap">
                                {{
                                    $t('Machine.SystemPanel.Values.Bandwidth', {
                                        bandwidth: formatFilesize(interfaceStats.bandwidth),
                                    })
                                }}
                            </span>
                            ,
                            <span class="text-no-wrap">
                                {{
                                    $t('Machine.SystemPanel.Values.Received', {
                                        received: formatFilesize(interfaceStats.rx_bytes),
                                    })
                                }}
                            </span>
                            ,
                            <span class="text-no-wrap">
                                {{
                                    $t('Machine.SystemPanel.Values.Transmitted', {
                                        transmitted: formatFilesize(interfaceStats.tx_bytes),
                                    })
                                }}
                            </span>
                        </div>
                    </template>
                </div>
            </v-col>
            <v-col v-if="cpuUsage !== null" class="px-2 col-auto d-flex flex-column justify-center align-center">
                <v-progress-circular :rotate="-90" :size="55" :width="7" :value="cpuUsage" :color="cpuUsageColor">
                    {{ cpuUsage }}
                </v-progress-circular>
                <span class="mt-2">{{ $t('Machine.SystemPanel.Cpu') }}</span>
            </v-col>
            <v-col v-else class="px-2 col-auto d-flex flex-column justify-center align-center">
                <v-progress-circular
                    :rotate="-90"
                    :size="55"
                    :width="7"
                    :value="hostStats.loadPercent"
                    :color="hostStats.loadProgressColor">
                    {{ hostStats.loadPercent }}
                </v-progress-circular>
                <span class="mt-2">{{ $t('Machine.SystemPanel.Load') }}</span>
            </v-col>
            <v-col
                v-if="hostStats.memUsage !== null"
                class="px-2 col-auto d-flex flex-column justify-center align-center">
                <v-progress-circular
                    :rotate="-90"
                    :size="55"
                    :width="7"
                    :value="hostStats.memUsage"
                    :color="hostStats.memUsageColor">
                    {{ hostStats.memUsage }}
                </v-progress-circular>
                <span class="mt-2">{{ $t('Machine.SystemPanel.Memory') }}</span>
            </v-col>
        </v-row>
        <v-dialog v-model="hostDetailsDialog" :max-width="600" :max-height="500" scrollable>
            <panel
                :title="$t('Machine.SystemPanel.HostDetails')"
                :icon="mdiTextBoxSearchOutline"
                card-class="machine-systemload-host-details-dialog"
                :margin-bottom="false">
                <template #buttons>
                    <v-btn icon tile @click="hostDetailsDialog = false">
                        <v-icon>{{ mdiCloseThick }}</v-icon>
                    </v-btn>
                </template>
                <v-card-text class="pt-5 px-0">
                    <overlay-scrollbars style="height: 350px" class="px-6">
                        <template v-if="Object.keys(systemInfo).length">
                            <div v-for="(infoGroup, key, index) of systemInfo" :key="key">
                                <template v-if="key !== 'available_services'">
                                    <v-row :class="index ? 'mt-5' : ''">
                                        <v-col>
                                            <span class="headline">{{ key }}</span>
                                        </v-col>
                                    </v-row>
                                    <div v-for="(value, key2, index2) in infoGroup" :key="key2">
                                        <v-divider v-if="index2" class="my-3"></v-divider>
                                        <v-row>
                                            <v-col>{{ key2 }}</v-col>
                                            <v-col class="text-right">{{ value }}</v-col>
                                        </v-row>
                                    </div>
                                </template>
                            </div>
                        </template>
                        <template v-else>
                            <v-row class="mt-5">
                                <v-col>
                                    <p>{{ $t('Machine.SystemPanel.NoMoreInfos') }}</p>
                                </v-col>
                            </v-row>
                        </template>
                    </overlay-scrollbars>
                </v-card-text>
            </panel>
        </v-dialog>
    </div>
</template>

<script lang="ts">
import { Component, Mixins } from 'vue-property-decorator'
import BaseMixin from '@/components/mixins/base'
import Panel from '@/components/ui/Panel.vue'
import { formatFilesize } from '@/plugins/helpers'
import { mdiTextBoxSearchOutline, mdiCloseThick } from '@mdi/js'
import type { ServerState, ServerStateNetworkInterface } from '@/store/server/types'
import type { PrinterStateTempSensorReading } from '@/store/printer/types'
import type { SystemInfo } from '@/types/moonraker/MachineRPC'

/** Returns the theme color of a usage in percent */
const usageColor = (percent: number | null): string => {
    if (percent !== null && percent > 95) return 'error'
    if (percent !== null && percent > 80) return 'warning'
    return 'primary'
}
@Component({
    components: { Panel },
})
export default class SystemPanelHost extends Mixins(BaseMixin) {
    formatFilesize = formatFilesize
    mdiCloseThick = mdiCloseThick
    mdiTextBoxSearchOutline = mdiTextBoxSearchOutline

    private hostDetailsDialog = false

    get hostStats() {
        const systemInfo: ServerState['system_info'] = this.$store.state.server?.system_info ?? null
        if (!systemInfo) return null

        const { cpu_info, distribution } = systemInfo
        const printer = this.$store.state.printer
        let version = printer?.software_version ? printer.software_version.split('-').slice(0, 4).join('-') : null
        if (printer?.app_name) version = printer.app_name + ' ' + version

        const load = Math.round((printer?.system_stats?.sysload ?? 0) * 100) / 100
        const loadPercent = Math.min(Math.round((load / (cpu_info?.cpu_count ?? 1)) * 100), 100)

        let memoryFormat: string | null = null
        let memUsage: number | null = null
        const memAvail = (printer?.system_stats?.memavail ?? 0) * 1024
        const memTotal = (cpu_info?.total_memory ?? 0) * 1024
        if (memAvail > 0 && memTotal > 0) {
            memoryFormat = formatFilesize(memTotal - memAvail) + ' / ' + formatFilesize(memTotal)
            memUsage = Math.round(((memTotal - memAvail) / memTotal) * 100)
        } else if (memTotal) {
            memoryFormat = formatFilesize(memTotal)
        }

        let tempSensor: PrinterStateTempSensorReading | null = this.$store.getters['printer/hostTempSensor']
        const cpuTemp: ServerState['cpu_temp'] = this.$store.state.server?.cpu_temp ?? null
        if (tempSensor === null && typeof cpuTemp === 'number') {
            tempSensor = { temperature: cpuTemp.toFixed(0), measured_min_temp: null, measured_max_temp: null }
        }

        return {
            cpuName: cpu_info?.processor ?? null,
            cpuDesc: cpu_info?.cpu_desc ?? null,
            bits: cpu_info?.bits ?? null,
            version,
            os: distribution?.name ?? null,
            release_info: distribution?.release_info ?? null,
            load,
            loadPercent,
            loadProgressColor: usageColor(loadPercent),
            memoryFormat,
            memUsage,
            memUsageColor: usageColor(memUsage),
            tempSensor,
        }
    }

    get systemInfo(): Partial<SystemInfo> {
        return this.$store.state.server?.system_info ?? {}
    }

    get releaseName() {
        const name = this.hostStats?.release_info?.name ?? ''

        if (name.startsWith('#')) return this.hostStats?.release_info?.id ?? null
        if (name.startsWith('0.')) return null

        return name
    }

    get directory() {
        return this.$store.getters['files/getDirectory']('gcodes')
    }

    get disk_usage() {
        return this.directory?.disk_usage ?? { used: 0, free: 0, total: 0 }
    }

    get cpuUsage(): number | null {
        const cpu = this.$store.state.server?.system_cpu_usage?.cpu
        return cpu === undefined ? null : Math.round(cpu)
    }

    get cpuUsageColor(): string {
        return usageColor(this.cpuUsage)
    }

    /** Network interfaces known to the system info and CAN interfaces, without the loopback interface */
    get networkInterfaces(): Record<string, ServerStateNetworkInterface> {
        const networkStats: ServerState['network_stats'] = this.$store.state.server?.network_stats ?? {}
        const systemNetwork = this.$store.state.server?.system_info?.network ?? {}
        const interfaces: Record<string, ServerStateNetworkInterface> = {}
        for (const [name, stats] of Object.entries(networkStats)) {
            const details = systemNetwork[name]
            if (name === 'lo' || (!details && !name.startsWith('can'))) continue
            interfaces[name] = { ...stats, details }
        }

        return interfaces
    }

    getIpAddress(ip_addresses: { family: string; address: string }[]) {
        const ipv4 = ip_addresses.find((address) => address.family === 'ipv4')
        if (ipv4) return ` (${ipv4.address})`

        const ipv6 = ip_addresses.find((address) => address.family === 'ipv6')
        if (ipv6) return ` (${ipv6.address})`

        return null
    }

    get cpuDesc() {
        return this.hostStats?.cpuDesc ?? null
    }

    get cpuName() {
        const { cpuName = null, bits = null } = this.hostStats ?? {}
        return bits ? `${cpuName}, ${bits}` : cpuName
    }
}
</script>

<style scoped>
.cursor--pointer {
    cursor: pointer;
}
</style>
