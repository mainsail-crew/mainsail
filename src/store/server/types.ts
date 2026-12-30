import { ServerPowerState } from '@/store/server/power/types'
import { ServerSensorState } from '@/store/server/sensor/types'
import { ServerSpoolmanState } from '@/store/server/spoolman/types'
import { ServerUpdateManagerState } from '@/store/server/updateManager/types'
import { ServerHistoryState } from '@/store/server/history/types'
import { ServerTimelapseState } from '@/store/server/timelapse/types'
import { ServerAnnouncementsState } from '@/store/server/announcements/types'
import { ServerJobQueueState } from '@/store/server/jobQueue/types'
import { ServerAuthorizationState } from '@/store/server/authorization/types'
import type { RPCResult } from '@/types/moonraker'

import type { ProcStats, SystemInfo } from '@/types/moonraker/MachineRPC'
import type { ServerInfo } from '@/types/moonraker/ServerRPC'

export interface ServerState extends Omit<ServerInfo, 'klippy_state'> {
    connection_id: number | null
    klippy_state: ServerInfo['klippy_state'] | ''
    klippy_message: string
    failed_init_components: string[]
    events: ServerStateEvent[]
    config: RPCResult<'server.config'>
    system_info: SystemInfo | null
    system_boot_at: Date | null
    moonraker_stats: ProcStats['moonraker_stats'][number] | null
    cpu_temp: ProcStats['cpu_temp']
    throttled_state: NonNullable<ProcStats['throttled_state']>
    network_stats: ProcStats['network']
    system_cpu_usage: ProcStats['system_cpu_usage']
    dbNamespaces: string[]
    console_cleared_this_session: boolean
}

/** The state of the server module including the state of its sub modules */
export interface ServerStateWithModules extends ServerState {
    announcements: ServerAnnouncementsState
    authorization: ServerAuthorizationState
    history: ServerHistoryState
    jobQueue: ServerJobQueueState
    power: ServerPowerState
    sensor: ServerSensorState
    spoolman: ServerSpoolmanState
    timelapse: ServerTimelapseState
    updateManager: ServerUpdateManagerState
}

export interface ServerStateEvent {
    id: string
    date: Date
    time?: number
    type: string
    message: string
    formatMessage: string
}

export interface ServerStateEventPrompt {
    date: Date
    type: string
    message: string
    children?: ServerStateEventPrompt[]
}

export type ServerStateNetworkInterface = ProcStats['network'][string] & {
    details?: SystemInfo['network'][string]
}
