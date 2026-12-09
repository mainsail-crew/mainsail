import { describe, expect, it } from 'vitest'
import { mutations } from '@/store/socket/mutations'
import type { SocketState } from '@/store/socket/types'

const createState = (): SocketState =>
    ({ hostname: 'localhost', port: 80, path: '', isConnecting: false }) as SocketState

describe('socket/mutations', () => {
    describe('setData', () => {
        it('stores the values', () => {
            const state = createState()

            mutations.setData(state, { hostname: 'voron.local', port: 7125, isConnecting: true })

            expect(state).toMatchObject({ hostname: 'voron.local', port: 7125, isConnecting: true })
        })

        it('converts the port of a remote printer form to a number', () => {
            const state = createState()

            mutations.setData(state, { hostname: 'voron.local', port: '7125' })

            expect(state.port).toBe(7125)
        })
    })
})
