import { describe, expect, it } from 'vitest'
import {
    DEFAULT_WEBCAM_OVERLAY_TEMPLATE,
    resolveWebcamOverlayTemplate,
    WebcamOverlayGetterValues,
    WebcamOverlayPrinterState,
} from '@/components/webcams/webcamOverlayTemplate'

const baseGetters: WebcamOverlayGetterValues = {
    printPercent: 0.85,
    estimatedTimeEtaFormatted: '17:35',
    printCurrentLayer: 42,
    printMaxLayers: 200,
}

describe('webcamOverlayTemplate', () => {
    it('replaces known tokens in auto mode', () => {
        const printer: WebcamOverlayPrinterState = {
            extruder: { temperature: 210, target: 215 },
            heater_bed: { temperature: 60, target: 60 },
            toolhead: { extruder: 'extruder' },
        }

        const result = resolveWebcamOverlayTemplate(
            'Extruder: %temp_extruder% | Bed: %temp_bed% | %percent_done% | %eta%',
            printer,
            baseGetters,
            'auto'
        )

        expect(result).toBe('Extruder: 210.0 / 215.0°C | Bed: 60.0 / 60.0°C | 85% | 17:35')
    })

    it('uses dummy values in preview mode', () => {
        const result = resolveWebcamOverlayTemplate(DEFAULT_WEBCAM_OVERLAY_TEMPLATE, {}, baseGetters, 'dummy')

        expect(result).toContain('210.0°C')
        expect(result).toContain('85%')
    })
})