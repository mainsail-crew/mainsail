import { describe, expect, it } from 'vitest'
import { getters } from '@/store/server/updateManager/getters'
import { getDefaultState } from '@/store/server/updateManager'
import type { ServerUpdateManagerState, ServerUpdateManagerStateSoftware } from '@/store/server/updateManager/types'
import type { RootState } from '@/store/types'
import { commit, gitRepo, netStatus } from './fixtures'

const createState = (overrides: Partial<ServerUpdateManagerState>): ServerUpdateManagerState => ({
    ...getDefaultState(),
    ...overrides,
})

const sortedSoftware = (state: ServerUpdateManagerState) =>
    getters.sortedSoftware(state, {}, {} as RootState, {}) as ServerUpdateManagerStateSoftware[]

const names = (software: ServerUpdateManagerStateSoftware[]) => software.map((entry) => entry.name)

describe('server/updateManager/getters', () => {
    it('sorts the software case-insensitively by name without changing the state', () => {
        const state = createState({
            software: [netStatus('moonraker'), netStatus('Crowsnest'), netStatus('klipper')],
        })

        expect(names(sortedSoftware(state))).toEqual(['Crowsnest', 'klipper', 'moonraker'])
        expect(names(state.software)).toEqual(['moonraker', 'Crowsnest', 'klipper'])
    })

    it('lists the software with an available update', () => {
        const state = createState({
            software: [
                gitRepo('klipper', { commits_behind: [{ ...commit('a'), date: 0 }] }),
                gitRepo('moonraker'),
                netStatus('mainsail', { remote_version: 'v1.1.0' }),
                netStatus('fluidd'),
            ],
        })

        const updatable = getters.updatableSoftware(
            state,
            { sortedSoftware: sortedSoftware(state) },
            {} as RootState,
            {}
        )

        expect(names(updatable as ServerUpdateManagerStateSoftware[])).toEqual(['klipper', 'mainsail'])
    })

    it('detects the system updater', () => {
        const hasSystemUpdater = (state: ServerUpdateManagerState) =>
            getters.hasSystemUpdater(state, {}, {} as RootState, {})

        expect(hasSystemUpdater(createState({ system: null }))).toBe(false)
        expect(hasSystemUpdater(createState({ system: { package_count: 0, package_list: [] } }))).toBe(true)
    })
})
