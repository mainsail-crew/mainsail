import { GetterTree } from 'vuex'
import { ServerState, ServerStateEvent, ServerStateNetworkInterface } from '@/store/server/types'
import { formatConsoleMessage, formatFilesize } from '@/plugins/helpers'
import { RootState } from '@/store/types'
import type { PrinterStateTempSensorReading } from '@/store/printer/types'

interface HostStats {
    cpuName: string | null
    cpuDesc: string | null
    bits: string | null
    version: string | null
    pythonVersion: string | null
    os: string | null
    release_info: Record<string, string> | null
    load: number
    loadPercent: number
    loadProgressColor: string
    memoryFormat: string | null
    memUsed: string
    memAvail: string
    memTotal: string
    memUsage: null | number
    memUsageColor: string
    tempSensor: PrinterStateTempSensorReading | null
}

export const getters: GetterTree<ServerState, RootState> = {
    getConsoleEvents:
        (state) =>
        (reverse = true, limit = 500): ServerStateEvent[] => {
            const events = state.events.slice(-limit)

            if (events.length < 20 && !state.console_cleared_this_session) {
                const date = events.length ? events[0].date : new Date()
                let message = ''

                message += '- Type <a class="command text--blue">HELP</a> to get a list of available commands.\n'
                message += '- Click on the "?" button to get a searchable list.\n'
                message += '- Commands in the console are clickable and will be placed into the input field.\n'
                message +=
                    '- Use the tab key to complete your inputs. If there are several options, a list is displayed.\n'
                message += '- Use the ⇵ arrow keys to navigate through the previous entries.\n'

                events.unshift({
                    id: 'console-help',
                    date: date,
                    message: message,
                    formatMessage: formatConsoleMessage(message),
                    type: 'response',
                })
            }

            return reverse ? events.reverse() : events
        },

    getConfigSection:
        (state) =>
        <T = Record<string, unknown>>(section: string, fallback: T | null = null): T | null => {
            const config = state.config?.config ?? {}
            if (section in config) return config[section] as T
            return fallback
        },

    getConfigValue:
        (state, getters) =>
        <T = unknown>(section: string, attribute: string, fallback: T | null = null): T | null => {
            const sectionData = getters.getConfigSection(section)
            if (sectionData !== null && attribute in sectionData) return sectionData[attribute] as T
            return fallback
        },

    hostStats: (state, _getters, rootState, rootGetters): HostStats | null => {
        if (!state.system_info) return null

        const { cpu_info, distribution, python } = state.system_info
        const softwareVersion = rootState.printer?.software_version
        const appName = rootState.printer?.app_name
        let version = softwareVersion ? softwareVersion.split('-').slice(0, 4).join('-') : null
        if (appName) version = appName + ' ' + version

        const pythonVersion = python?.version_string?.split(' ')[0] ?? null
        const cpuCores = cpu_info?.cpu_count ?? 1
        const load = Math.round((rootState.printer?.system_stats?.sysload ?? 0) * 100) / 100
        const loadPercent = Math.round((load / cpuCores) * 100)

        let loadProgressColor = 'primary'
        if (loadPercent > 95) loadProgressColor = 'error'
        else if (loadPercent > 80) loadProgressColor = 'warning'

        let memoryFormat: null | string = null
        let memUsage: null | number = null
        const memAvail = (rootState.printer?.system_stats?.memavail ?? 0) * 1024
        const memTotal = (cpu_info?.total_memory ?? 0) * 1024

        if (memAvail > 0 && memTotal > 0) {
            memoryFormat = formatFilesize(memTotal - memAvail) + ' / ' + formatFilesize(memTotal)
            memUsage = Math.round(((memTotal - memAvail) / memTotal) * 100)
        } else if (memTotal) {
            memoryFormat = formatFilesize(memTotal)
        }

        let memUsageColor = 'primary'
        if (memUsage && memUsage > 95) memUsageColor = 'error'
        else if (memUsage && memUsage > 80) memUsageColor = 'warning'

        let tempSensor: PrinterStateTempSensorReading | null = rootGetters['printer/hostTempSensor']
        if (tempSensor === null && typeof state.cpu_temp === 'number') {
            tempSensor = {
                temperature: state.cpu_temp.toFixed(0),
                measured_min_temp: null,
                measured_max_temp: null,
            }
        }

        return {
            cpuName: cpu_info?.processor ?? null,
            cpuDesc: cpu_info?.cpu_desc ?? null,
            bits: cpu_info?.bits ?? null,
            version,
            pythonVersion,
            os: distribution?.name ?? null,
            release_info: distribution?.release_info ?? null,
            load,
            loadPercent: Math.min(loadPercent, 100),
            loadProgressColor,
            memoryFormat,
            memUsed: formatFilesize(memTotal - memAvail),
            memAvail: formatFilesize(memAvail),
            memTotal: formatFilesize(memTotal),
            memUsage,
            memUsageColor,
            tempSensor,
        }
    },

    cpuUsage: (state): number | null => {
        const cpu = state.system_cpu_usage.cpu
        return cpu === undefined ? null : Math.round(cpu)
    },

    networkInterfaces: (state): Record<string, ServerStateNetworkInterface> => {
        const interfaces: Record<string, ServerStateNetworkInterface> = {}
        for (const [name, stats] of Object.entries(state.network_stats)) {
            const details = state.system_info?.network?.[name]
            if (name === 'lo' || (!details && !name.startsWith('can'))) continue
            // the host panel checks the details with the "in" operator, so the key must not exist without a value
            interfaces[name] = details ? { ...stats, details } : { ...stats }
        }

        return interfaces
    },

    throttledStateFlags: (state): string[] =>
        state.throttled_state.flags
            .filter((flag) => flag !== '?')
            .map((flag) => {
                flag = flag.replace(/[ -]/g, '')
                return flag.charAt(0).toUpperCase() + flag.slice(1)
            }),
}
