import { describe, expect, it } from 'vitest'
import { datasetKey, hideObjects, serieDatasetType, serieObjectName } from '@/store/printer/tempHistory/helpers'

describe('printer/tempHistory/helpers', () => {
    it('splits a serie name into object name and dataset type', () => {
        const serieName = datasetKey('temperature_sensor chamber-left', 'target')

        expect(serieObjectName(serieName)).toBe('temperature_sensor chamber-left')
        expect(serieDatasetType(serieName)).toBe('target')
    })

    it('hides all series of the given objects without mutating the selection', () => {
        const selected = {
            'extruder-temperature': true,
            'extruder-power': false,
            'temperature_sensor mcu-temperature': true,
            'heater_bed-temperature': true,
        }

        const result = hideObjects(selected, ['extruder', 'temperature_sensor mcu'])

        expect(result).toEqual({
            'extruder-temperature': false,
            'extruder-power': false,
            'temperature_sensor mcu-temperature': false,
            'heater_bed-temperature': true,
        })
        expect(selected['extruder-temperature']).toBe(true)
    })
})
