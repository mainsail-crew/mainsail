// @vitest-environment jsdom
import { describe, expect, it, vi } from 'vitest'
import Vue from 'vue'
import Vuex, { Store } from 'vuex'
import SystemPanelHost from '@/components/panels/Machine/SystemPanelHost.vue'
import { getDefaultState } from '@/store/server'
import type { ServerState } from '@/store/server/types'

vi.mock('@/plugins/i18n', () => ({ default: {} }))
vi.mock('@/plugins/router', () => ({ default: {} }))
Vue.use(Vuex)

// the build type check resolves .vue files with a generic shim, so the used members are typed here
interface SystemPanelHostInstance {
    hostStats: Record<string, unknown> | null
    cpuName: string | null
    cpuUsage: number | null
    networkInterfaces: Record<string, { details?: unknown }>
    $destroy(): void
}

const createPanel = (server: ServerState, printer: Record<string, unknown> = {}) => {
    const store = new Store({
        modules: {
            server: { namespaced: true, state: server },
            printer: { namespaced: true, state: printer, getters: { hostTempSensor: () => null } },
        },
    })
    return new SystemPanelHost({ store }) as unknown as SystemPanelHostInstance
}

const stats = {
    rx_bytes: 1,
    tx_bytes: 2,
    rx_packets: 0,
    tx_packets: 0,
    rx_errs: 0,
    tx_errs: 0,
    rx_drop: 0,
    tx_drop: 0,
    bandwidth: 3,
}

describe('SystemPanelHost', () => {
    it('builds the host stats from the system info, the Klipper stats and the CPU temperature', () => {
        const server = getDefaultState()
        const panel = createPanel(server, {
            app_name: 'Klipper',
            software_version: 'v0.12.0-123-gabcdef-dirty-extra',
            system_stats: { sysload: 3.456, memavail: 256 },
        })
        expect(panel.hostStats).toBeNull()

        server.cpu_temp = 51.4
        server.system_info = {
            cpu_info: { processor: 'aarch64', bits: '64bit', cpu_count: 4, total_memory: 1024 },
            distribution: { name: 'Debian' },
        } as unknown as ServerState['system_info']

        expect(panel.hostStats).toMatchObject({
            version: 'Klipper v0.12.0-123-gabcdef-dirty',
            os: 'Debian',
            load: 3.46,
            loadPercent: 87,
            loadProgressColor: 'warning',
            memoryFormat: '768.0 kB / 1024.0 kB',
            memUsage: 75,
            memUsageColor: 'primary',
            tempSensor: { temperature: '51', measured_min_temp: null, measured_max_temp: null },
        })
        expect(panel.cpuName).toBe('aarch64, 64bit')
        panel.$destroy()
    })

    it('rounds the CPU usage and returns null before the first reading', () => {
        const server = getDefaultState()
        const panel = createPanel(server)
        expect(panel.cpuUsage).toBeNull()

        server.system_cpu_usage = { cpu: 12.6 }
        expect(panel.cpuUsage).toBe(13)
        panel.$destroy()
    })

    it('lists known and CAN network interfaces without the loopback interface', () => {
        const server = getDefaultState()
        const eth0 = { mac_address: '00:11:22:33:44:55', ip_addresses: [] }
        server.network_stats = { lo: stats, eth0: stats, can0: stats, docker0: stats }
        server.system_info = { network: { eth0 } } as unknown as ServerState['system_info']
        const panel = createPanel(server)

        expect(Object.keys(panel.networkInterfaces)).toEqual(['eth0', 'can0'])
        expect(panel.networkInterfaces.eth0.details).toEqual(eth0)
        expect(panel.networkInterfaces.can0.details).toBeUndefined()
        panel.$destroy()
    })
})
