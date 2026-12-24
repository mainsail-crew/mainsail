import { describe, expect, it } from 'vitest'
import type { GetterTree } from 'vuex'
import { getters as moduleGetters } from '@/store/server/spoolman/getters'
import { getDefaultState } from '@/store/server/spoolman'
import type { ServerSpoolmanState } from '@/store/server/spoolman/types'
import type { RootState } from '@/store/types'
import type { SpoolmanSpool } from '@/types/spoolman'
import { spool } from './fixtures'

/** The tests access the getters by a dynamic name */
const getters: GetterTree<ServerSpoolmanState, RootState> = moduleGetters

const callGetter = <T>(name: string, spools: SpoolmanSpool[]): T => {
    const state = { ...getDefaultState(), spools }

    return getters[name](state, {}, {} as RootState, {}) as T
}

describe('server/spoolman/getters', () => {
    it('finds a spool by ID and returns null for unknown spools', () => {
        const spools = [spool(1), spool(2)]
        const getSpool = callGetter<(id: number | null) => SpoolmanSpool | null>('getSpool', spools)

        expect(getSpool(2)).toBe(spools[1])
        expect(getSpool(3)).toBeNull()
        expect(getSpool(null)).toBeNull()
    })
})
