import { describe, expect, it } from 'vitest'
import { mutations } from '@/store/printer/tempHistory/mutations'
import { getDefaultState } from '@/store/printer/tempHistory'
import { serie, sourceEntry, targetSerie } from './fixtures'

describe('printer/tempHistory/mutations', () => {
    it('appends entries and drops the oldest ones above maxHistory', () => {
        const state = getDefaultState()
        const entries = [sourceEntry(3), sourceEntry(2), sourceEntry(1)]

        entries.forEach((entry) => mutations.addToSource(state, { entry, maxHistory: 2 }))

        expect(state.source).toEqual([entries[1], entries[2]])
    })

    it('keeps the source empty when maxHistory is 0', () => {
        const state = getDefaultState()

        mutations.addToSource(state, { entry: sourceEntry(1), maxHistory: 0 })

        expect(state.source).toEqual([])
    })

    it('recolors all series of an object without mutating the old series', () => {
        const state = getDefaultState()
        const temperature = serie('extruder-temperature')
        const target = targetSerie('extruder-target')
        const other = serie('extruder1-temperature')
        mutations.setSeries(state, [temperature, target, other])

        mutations.setColor(state, { name: 'extruder', color: '#ff0000' })

        const [newTemperature, newTarget, newOther] = state.series
        expect(newTemperature.color).toBe('#ff0000')
        expect(newTemperature.lineStyle.color).toBe('#ff0000')
        expect(newTemperature.emphasis.lineStyle.color).toBe('#ff0000')
        expect(newTarget.areaStyle?.color).toBe('#ff0000')
        expect(newTarget.emphasis.areaStyle?.color).toBe('#ff0000')
        expect(newOther).toBe(other)
        expect(temperature.lineStyle.color).toBe('#ffffff')
        expect(target.areaStyle?.color).toBe('#ffffff')
    })

    it('resets the state', () => {
        const state = getDefaultState()
        mutations.setSeries(state, [serie('extruder-temperature')])
        mutations.setSource(state, [sourceEntry(1)])

        mutations.reset(state)

        expect(state).toEqual(getDefaultState())
    })
})
