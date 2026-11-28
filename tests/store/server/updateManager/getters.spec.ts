import { describe, expect, it } from 'vitest'
import { getters } from '@/store/server/updateManager/getters'
import { getDefaultState } from '@/store/server/updateManager'
import type { ServerUpdateManagerState, ServerUpdateManagerStateGuiList } from '@/store/server/updateManager/types'
import type { RootState } from '@/store/types'
import { software } from './fixtures'

const callGetter = <T>(name: string, overrides: Partial<ServerUpdateManagerState>): T => {
    const state = { ...getDefaultState(), ...overrides }

    return getters[name](state, {}, {} as RootState, {}) as T
}

describe('server/updateManager/getters', () => {
    it('lists all software sorted case-insensitively by name', () => {
        const list = callGetter<ServerUpdateManagerStateGuiList[]>('updaterList', {
            software: [software('moonraker'), software('Crowsnest'), software('klipper')],
        })

        expect(list.map((entry) => entry.name)).toEqual(['Crowsnest', 'klipper', 'moonraker'])
    })

    it('lists git repos as git and all other updaters as release based', () => {
        const list = callGetter<ServerUpdateManagerStateGuiList[]>('updaterList', {
            software: [
                software('a', { configured_type: 'git_repo' }),
                software('b', { configured_type: 'web' }),
                software('c', { configured_type: 'zip' }),
                software('d', { configured_type: 'executable' }),
                software('e', { configured_type: 'python' }),
            ],
        })

        expect(list.map((entry) => entry.type)).toEqual(['git', 'web', 'web', 'web', 'web'])
        expect(list[0].data.name).toBe('a')
    })

    it('detects the system updater', () => {
        expect(callGetter<boolean>('hasSystemUpdater', { system: null })).toBe(false)
        expect(callGetter<boolean>('hasSystemUpdater', { system: { package_count: 0, package_list: [] } })).toBe(true)
    })
})
