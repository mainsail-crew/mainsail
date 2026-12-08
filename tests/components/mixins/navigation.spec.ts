import { describe, expect, it } from 'vitest'
import { naviEmbedPath } from '@/components/mixins/navigation'

describe('naviEmbedPath', () => {
    it('builds a route from the title', () => {
        expect(naviEmbedPath('Phase Correction')).toBe('/embed/phase-correction')
    })

    it('drops accents and other characters', () => {
        expect(naviEmbedPath('  Spoolman / Filaments  ')).toBe('/embed/spoolman-filaments')
        expect(naviEmbedPath('Kalibrace pohonů')).toBe('/embed/kalibrace-pohonu')
    })

    it('returns undefined when nothing is left', () => {
        expect(naviEmbedPath('🔥')).toBeUndefined()
        expect(naviEmbedPath('打印机设置')).toBeUndefined()
    })
})
