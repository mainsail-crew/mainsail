import { describe, expect, it } from 'vitest'
import { mutations } from '@/store/server/updateManager/mutations'
import { getDefaultState } from '@/store/server/updateManager'
import { netStatus } from './fixtures'

const response = (message: string, complete = false) => ({ application: 'klipper', proc_id: 1, message, complete })

describe('server/updateManager/mutations', () => {
    it('sets the status without touching the update response', () => {
        const state = getDefaultState()
        mutations.addUpdateResponse(state, response('Updating...'))
        const updateResponse = state.updateResponse

        mutations.setStatus(state, {
            busy: true,
            github_rate_limit: 60,
            github_requests_remaining: 10,
            github_limit_reset_time: 1000,
            software: [netStatus('mainsail')],
            system: null,
        })

        expect(state.busy).toBe(true)
        expect(state.github_requests_remaining).toBe(10)
        expect(state.software.map((entry) => entry.name)).toEqual(['mainsail'])
        expect(state.updateResponse).toBe(updateResponse)
    })

    it('appends update responses without mutating the previous object', () => {
        const state = getDefaultState()
        mutations.addUpdateResponse(state, response('first'))
        const previous = state.updateResponse

        mutations.addUpdateResponse(state, response('second', true))

        expect(previous.messages.map((entry) => entry.message)).toEqual(['first'])
        expect(state.updateResponse).toMatchObject({ application: 'klipper', complete: true })
        expect(state.updateResponse.messages.map((entry) => entry.message)).toEqual(['first', 'second'])
        expect(state.updateResponse.messages[1].date).toBeInstanceOf(Date)
    })

    it('only replaces a progress of the same update', () => {
        const state = getDefaultState()
        const messages = () => state.updateResponse.messages.map((entry) => entry.message)

        mutations.addUpdateResponse(state, response('Receiving objects: 20%'))
        mutations.addUpdateResponse(state, response('Receiving objects: 40%'))
        expect(messages()).toEqual(['Receiving objects: 40%'])

        mutations.addUpdateResponse(state, response('Error updating klipper', true))
        mutations.addUpdateResponse(state, response('Receiving objects: 5%'))
        mutations.addUpdateResponse(state, response('Receiving objects: 10%'))
        expect(messages()).toEqual(['Receiving objects: 40%', 'Error updating klipper', 'Receiving objects: 10%'])

        // the connection was lost during the update
        mutations.completeUpdateResponse(state)
        mutations.addUpdateResponse(state, response('Receiving objects: 1%'))
        expect(messages().slice(-2)).toEqual(['Receiving objects: 10%', 'Receiving objects: 1%'])
    })

    it('completes the update response and keeps the messages', () => {
        const state = getDefaultState()
        mutations.addUpdateResponse(state, response('first'))

        mutations.completeUpdateResponse(state)

        expect(state.updateResponse.complete).toBe(true)
        expect(state.updateResponse.application).toBe('klipper')
        expect(state.updateResponse.messages).toHaveLength(1)
    })

    it('resets the update response', () => {
        const state = getDefaultState()
        mutations.addUpdateResponse(state, response('first'))

        mutations.resetUpdateResponse(state)

        expect(state.updateResponse).toEqual({ application: '', complete: true, messages: [] })
    })

    it('resets the state', () => {
        const state = getDefaultState()
        mutations.setStatus(state, { ...getDefaultState(), busy: true, software: [netStatus('mainsail')] })

        mutations.reset(state)

        expect(state).toEqual(getDefaultState())
    })
})
