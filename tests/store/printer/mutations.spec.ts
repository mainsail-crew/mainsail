import { describe, expect, it } from 'vitest'
import { mutations } from '@/store/printer/mutations'
import type { PrinterState } from '@/store/printer/types'
import type { PrinterInfo } from '@/types/moonraker/PrinterRPC'
import type { GcodeMetadata } from '@/types/moonraker/FileManagerRPC'
import type { ScrewsTiltAdjustStatus } from '@/types/klipper/status'

const info = (overrides: Partial<PrinterInfo> = {}): PrinterInfo => ({
    state: 'ready',
    state_message: 'Printer is ready',
    hostname: 'voron',
    klipper_path: '/home/pi/klipper',
    python_path: '/home/pi/klippy-env/bin/python',
    process_id: 1,
    user_id: 1000,
    group_id: 1000,
    log_file: '/home/pi/printer_data/logs/klippy.log',
    config_file: '/home/pi/printer_data/config/printer.cfg',
    software_version: 'v0.12.0',
    cpu_info: '4 core ARMv7',
    ...overrides,
})

describe('printer/mutations', () => {
    it('removes all printer objects on reset, but keeps the sub modules', () => {
        const tempHistory = { source: [] }
        const state = { toolhead: {}, hostname: 'voron', tempHistory } as unknown as PrinterState

        mutations.reset(state, undefined)

        expect(state).toEqual({ tempHistory })
    })

    it('stores the printer info', () => {
        const state: PrinterState = {}

        mutations.setInfo(state, info())
        expect(state).toEqual({
            app_name: null,
            hostname: 'voron',
            software_version: 'v0.12.0',
            cpu_info: '4 core ARMv7',
        })

        mutations.setInfo(state, info({ app: 'Kalico' }))
        expect(state.app_name).toBe('Kalico')
    })

    describe('setStatus', () => {
        it('merges the attributes into existing objects and keeps the object reference', () => {
            const toolhead = { extruder: 'extruder', position: [0, 0, 0, 0] }
            const state = { toolhead } as PrinterState

            mutations.setStatus(state, { toolhead: { position: [1, 2, 3, 0] } })

            expect(state.toolhead).toBe(toolhead)
            expect(state.toolhead).toEqual({ extruder: 'extruder', position: [1, 2, 3, 0] })
        })

        it('adds new objects without keeping a reference to the payload', () => {
            const state: PrinterState = {}
            const payload = { fan: { speed: 0.5 } }

            mutations.setStatus(state, payload)
            mutations.setStatus(state, { fan: { rpm: 1000 } })

            expect(state.fan).toEqual({ speed: 0.5, rpm: 1000 })
            expect(payload.fan).toEqual({ speed: 0.5 })
        })

        it('replaces values, that are not plain objects', () => {
            const state: PrinterState = { broken: null }

            mutations.setStatus(state, { broken: { value: 1 } })

            expect(state.broken).toEqual({ value: 1 })
        })
    })

    it('stores a copy of the current file metadata', () => {
        const state: PrinterState = {}
        const file: GcodeMetadata = { filename: 'a.gcode', modified: 1, size: 2 }

        mutations.setCurrentFile(state, file)

        expect(state.current_file).toEqual(file)
        expect(state.current_file).not.toBe(file)
    })

    it('stores the endstop states', () => {
        const state: PrinterState = {}

        mutations.setEndstops(state, { x: 'open' })

        expect(state.endstops).toEqual({ x: 'open' })
    })

    describe('clearScrewsTiltAdjust', () => {
        it('clears the results without mutating the old object', () => {
            const screwsTiltAdjust: ScrewsTiltAdjustStatus = {
                error: true,
                results: { screw1: { z: 0.1, sign: 'CW', adjust: '00:15', is_base: false } },
                max_deviation: 0.1,
            }
            const state: PrinterState = { screws_tilt_adjust: screwsTiltAdjust }

            mutations.clearScrewsTiltAdjust(state, undefined)

            expect(state.screws_tilt_adjust).toEqual({ error: false, results: {}, max_deviation: 0.1 })
            expect(screwsTiltAdjust.error).toBe(true)
        })

        it('does nothing without a screws_tilt_adjust object', () => {
            const state: PrinterState = {}

            mutations.clearScrewsTiltAdjust(state, undefined)

            expect(state).toEqual({})
        })
    })
})
