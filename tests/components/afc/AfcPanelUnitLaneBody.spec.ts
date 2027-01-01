// @vitest-environment jsdom
import { afterEach, describe, expect, it, vi } from 'vitest'
import Vue from 'vue'
import Vuex, { Store } from 'vuex'
import AfcPanelUnitLaneBody from '@/components/panels/Afc/AfcPanelUnitLaneBody.vue'
import type { AfcLaneStatus } from '@/types/klipper/afc'

vi.mock('@/plugins/i18n', () => ({ default: {} }))
vi.mock('@/plugins/router', () => ({ default: {} }))
Vue.use(Vuex)

// the build type check resolves .vue files with a generic shim, so the used members are typed here
interface LaneBodyInstance {
    tooltipDisabled: boolean
    spoolFilamentHeadline: string
    spoolFilamentName: string
    hasMaterialDetails: boolean
    spoolMaterialDetails: string
    $destroy(): void
}

const rfidLane: Partial<AfcLaneStatus> = {
    spool_id: null,
    spool_vendor: 'Sakata',
    filament_name: 'PLA Basic',
    material: 'PLA',
    extruder_temp: 205,
    bed_temp: 60,
    weight: 1000,
}

// AFC resets a lane to these values, when it has no filament data
const clearedLane: Partial<AfcLaneStatus> = {
    spool_id: null,
    spool_vendor: '',
    filament_name: '',
    material: '',
    extruder_temp: null,
    bed_temp: null,
    weight: 0,
}

let body: LaneBodyInstance | null = null

const createBody = (lane: Partial<AfcLaneStatus>, spool: Record<string, unknown> | null = null) => {
    const store = new Store({
        modules: {
            printer: { namespaced: true, state: { 'AFC_lane lane1': lane } },
            server: {
                namespaced: true,
                modules: { spoolman: { namespaced: true, getters: { getSpool: () => () => spool } } },
            },
        },
    })
    body = new AfcPanelUnitLaneBody({ store, propsData: { name: 'lane1' } }) as unknown as LaneBodyInstance

    return body
}

describe('AfcPanelUnitLaneBody tooltip', () => {
    afterEach(() => {
        body?.$destroy()
        body = null
    })

    it('shows the AFC lane data without a Spoolman spool', () => {
        const body = createBody(rfidLane)

        expect(body.tooltipDisabled).toBe(false)
        expect(body.spoolFilamentHeadline).toBe('Sakata')
        expect(body.spoolFilamentName).toBe('PLA Basic')
        expect(body.spoolMaterialDetails).toBe('PLA | 205°C | 60°C')
    })

    it('prefers the data of the Spoolman spool', () => {
        const body = createBody(
            { ...rfidLane, spool_id: 7 },
            {
                filament: {
                    name: 'Galaxy Black',
                    material: 'PETG',
                    vendor: { name: 'Prusament' },
                    settings_extruder_temp: 250,
                    settings_bed_temp: 85,
                },
            }
        )

        expect(body.tooltipDisabled).toBe(false)
        expect(body.spoolFilamentHeadline).toBe('#7 | Prusament')
        expect(body.spoolFilamentName).toBe('Galaxy Black')
        expect(body.spoolMaterialDetails).toBe('PETG | 250°C | 85°C')
    })

    it('disables the tooltip for a lane without filament data', () => {
        expect(createBody(clearedLane).tooltipDisabled).toBe(true)
    })

    it('shows the temperatures of a lane without a material', () => {
        const body = createBody({ ...clearedLane, extruder_temp: 205 })

        expect(body.tooltipDisabled).toBe(false)
        expect(body.hasMaterialDetails).toBe(true)
        expect(body.spoolMaterialDetails).toBe('-- | 205°C')
    })

    it('supports AFC versions without a vendor in the lane status', () => {
        const body = createBody({ ...rfidLane, spool_vendor: undefined })

        expect(body.tooltipDisabled).toBe(false)
        expect(body.spoolFilamentHeadline).toBe('')
    })
})
