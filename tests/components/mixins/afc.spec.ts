import { describe, expect, it } from 'vitest'
import AfcMixin from '@/components/mixins/afc'
import { FileStateGcodefile } from '@/store/files/types'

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
