import { describe, expect, it } from 'vitest'
import AfcMixin from '@/components/mixins/afc'
import { FileStateGcodefile } from '@/store/files/types'
import type { SpoolmanSpool } from '@/types/spoolman'
import type { AfcLaneStatus } from '@/types/klipper/afc'

const createFile = (file: Partial<FileStateGcodefile>) => file as FileStateGcodefile

describe('AfcMixin afcGetUsedTools', () => {
    it('prefers referenced_tools, even when a filament weight rounds to 0', () => {
        const mixin = new AfcMixin()
        const file = createFile({ referenced_tools: [1, 0], filament_weights: [52.49, 0.0] })

        expect(mixin.afcGetUsedTools(file)).toEqual([0, 1])
    })

    it('falls back to filament_weights without referenced_tools', () => {
        const mixin = new AfcMixin()

        expect(mixin.afcGetUsedTools(createFile({ filament_weights: [52.49, 0.0, 3.2] }))).toEqual([0, 2])
        expect(mixin.afcGetUsedTools(createFile({ referenced_tools: [], filament_weights: [0, 1.5] }))).toEqual([1])
    })

    it('returns an empty list without metadata', () => {
        const mixin = new AfcMixin()

        expect(mixin.afcGetUsedTools(createFile({}))).toEqual([])
    })
})

describe('AfcMixin lane values', () => {
    const createMixin = (lane: Partial<AfcLaneStatus>) => {
        const mixin = new AfcMixin()
        mixin.getAfcLaneObject = () => lane
        mixin.$t = ((key: string, values: { weight: number }) => `${key.split('.').pop()} ${values.weight}`) as never

        return mixin
    }

    const lane = { spool_id: 7, material: 'PLA', filament_name: 'Lane name', weight: 400 }
    const spool = {
        id: 7,
        remaining_weight: 250.4,
        used_weight: 749.6,
        filament: {
            name: 'Spool name',
            material: 'PETG',
            vendor: { name: 'Vendor' },
            settings_extruder_temp: 240,
            settings_bed_temp: 80,
        },
    } as SpoolmanSpool

    it('prefers the spool over the lane', () => {
        const mixin = createMixin(lane)

        expect(mixin.getAfcLaneMaterial('lane1', spool)).toBe('PETG')
        expect(mixin.getAfcLaneFilamentName('lane1', spool)).toBe('Spool name')
        expect(mixin.getAfcLaneRemainingWeight('lane1', spool)).toBe(250.4)
    })

    it('falls back to the lane without a spool', () => {
        const mixin = createMixin(lane)

        expect(mixin.getAfcLaneMaterial('lane1', null)).toBe('PLA')
        expect(mixin.getAfcLaneFilamentName('lane1', null)).toBe('Lane name')
        expect(mixin.getAfcLaneRemainingWeight('lane1', null)).toBe(400)
    })

    it('builds the tooltip with all details', () => {
        const mixin = createMixin(lane)

        expect(mixin.buildAfcLaneTooltipHeadline('lane1', spool)).toBe('#7 | Vendor')
        expect(mixin.buildAfcLaneTooltipText('lane1', spool)).toBe(
            'Spool name\nPETG | 240°C | 80°C\nWeightRemaining 250 | WeightUsed 750'
        )
    })

    it('skips missing details in the tooltip', () => {
        const mixin = createMixin({ spool_id: 7 })

        expect(mixin.buildAfcLaneTooltipHeadline('lane1', null)).toBe('#7')
        expect(mixin.buildAfcLaneTooltipText('lane1', null)).toBe('')
    })
})
