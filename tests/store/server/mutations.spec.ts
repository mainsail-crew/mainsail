import { describe, expect, it, vi } from 'vitest'
import { mutations } from '@/store/server/mutations'
import { getDefaultState } from '@/store/server'
import { maxEventHistory } from '@/store/variables'

vi.mock('@/plugins/i18n', () => ({ default: {} }))
vi.mock('@/plugins/router', () => ({ default: {} }))

describe('server/mutations', () => {
    it('replaces autocomplete with the submitted command without mutating old events', () => {
        const state = getDefaultState()
        const previous = [{ id: '1', date: new Date(), message: 'G2', formatMessage: 'G2', type: 'autocomplete' }]
        state.events = previous
        const command = { ...previous[0], id: '2', type: 'command' }
        mutations.addEvent(state, command)
        expect(state.events).toEqual([command])
        expect(previous[0].type).toBe('autocomplete')
        state.events = Array(maxEventHistory).fill(command)
        mutations.addEvent(state, previous[0])
        expect(state.events).toHaveLength(maxEventHistory)
        expect(state.events.at(-1)).toEqual(previous[0])
    })

    it('moves an unavailable component to the failure list only once', () => {
        const state = getDefaultState()
        const components = ['power', 'history']
        state.components = components
        mutations.addFailedInitComponent(state, 'power')
        mutations.addFailedInitComponent(state, 'power')
        expect(state.failed_init_components).toEqual(['power'])
        expect(state.components).toEqual(['history'])
        expect(components).toEqual(['power', 'history'])
    })

    it('replaces config snapshots on reconnect and restores defaults on reset', () => {
        const state = getDefaultState()
        const previous = { ...state.config, config: { history: {} } }
        state.config = previous
        mutations.setData(state, { config: { ...previous, config: { power: {} } }, connection_id: 2 })
        expect(state.config.config).toEqual({ power: {} })
        expect(previous.config).toEqual({ history: {} })
        mutations.reset(state)
        expect(state).toEqual(getDefaultState())
    })
})
