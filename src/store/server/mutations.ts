import { MutationTree } from 'vuex'
import { getDefaultState } from './index'
import type { ServerState, ServerStateEvent } from './types'
import type { CpuThrottledNotification, ServiceStateChangedNotification } from '@/types/moonraker/MachineRPC'
import { maxEventHistory } from '@/store/variables'

export const mutations: MutationTree<ServerState> = {
    reset(state): void {
        Object.assign(state, getDefaultState())
    },

    setData(state, payload: Partial<ServerState>): void {
        Object.assign(state, payload)
    },

    setKlippyConnected(state): void {
        state.klippy_connected = true
    },

    setKlippyState(state, payload: ServerState['klippy_state']): void {
        state.klippy_state = payload
    },

    setKlippyMessage(state, payload: string): void {
        state.klippy_message = payload
    },

    setKlippyDisconnected(state): void {
        state.klippy_connected = false
        state.klippy_state = 'disconnected'
        state.klippy_message = 'Disconnected...'
    },

    setKlippyShutdown(state): void {
        state.klippy_state = 'shutdown'
        state.klippy_message = 'Shutdown...'
    },

    clearGcodeStore(state): void {
        state.events = []
    },

    setGcodeStore(state, events: ServerStateEvent[]): void {
        state.events = events
    },

    addEvent(state, event: ServerStateEvent): void {
        // a new autocomplete list or the chosen command replaces the shown autocomplete list
        if (['command', 'autocomplete'].includes(event.type) && state.events.at(-1)?.type === 'autocomplete') {
            state.events.pop()
        }

        state.events.push(event)
        if (state.events.length > maxEventHistory) state.events.splice(0, state.events.length - maxEventHistory)
    },

    setThrottledState(state, payload: CpuThrottledNotification | null): void {
        if (payload) state.throttled_state = payload
    },

    addRootDirectory(state, name: string): void {
        if (!state.registered_directories.includes(name))
            state.registered_directories = [...state.registered_directories, name]
    },

    updateServiceState(state, payload: ServiceStateChangedNotification): void {
        if (!state.system_info) return
        state.system_info = { ...state.system_info, service_state: { ...state.system_info.service_state, ...payload } }
    },

    addFailedInitComponent(state, component: string): void {
        state.components = state.components.filter((name) => name !== component)
        if (!state.failed_init_components.includes(component))
            state.failed_init_components = [...state.failed_init_components, component]
    },
}
