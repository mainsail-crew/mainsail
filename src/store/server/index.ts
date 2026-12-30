import { Module } from 'vuex'
import { ServerState } from '@/store/server/types'
import { actions } from '@/store/server/actions'
import { mutations } from '@/store/server/mutations'
import { getters } from '@/store/server/getters'

// import modules
import { power } from '@/store/server/power'
import { updateManager } from '@/store/server/updateManager'
import { history } from '@/store/server/history'
import { timelapse } from '@/store/server/timelapse'
import { jobQueue } from '@/store/server/jobQueue'
import { announcements } from '@/store/server/announcements'
import { spoolman } from '@/store/server/spoolman'
import { sensor } from '@/store/server/sensor'
import { authorization } from '@/store/server/authorization'
import { RootState } from '@/store/types'

// create getDefaultState
export const getDefaultState = (): ServerState => {
    return {
        connection_id: null,
        klippy_connected: false,
        klippy_state: '',
        klippy_message: '',
        components: [],
        failed_components: [],
        failed_init_components: [],
        warnings: [],
        registered_directories: [],
        events: [],
        config: {
            config: {},
            orig: {},
            files: [],
        },
        system_info: null,
        system_boot_at: null,
        cpu_temp: null,
        moonraker_stats: null,
        throttled_state: {
            bits: 0,
            flags: [],
        },
        network_stats: {},
        system_cpu_usage: {},
        dbNamespaces: [],
        api_version: [0, 0, 0],
        api_version_string: '',
        websocket_count: 0,
        moonraker_version: '',
        console_cleared_this_session: false,
    }
}

// initial state
const state = getDefaultState()

export const server: Module<ServerState, RootState> = {
    namespaced: true,
    state,
    getters,
    actions,
    mutations,
    modules: {
        power,
        updateManager,
        history,
        timelapse,
        jobQueue,
        announcements,
        spoolman,
        sensor,
        authorization,
    },
}
