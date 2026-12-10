import { describe, expect, it } from 'vitest'
import { buildEsp32ControlUrl, resolveEsp32ControlBaseUrl } from '@/helpers/esp32CamApi'

describe('esp32CamApi', () => {
    describe('resolveEsp32ControlBaseUrl', () => {
        it('uses explicit control_url when provided and preserves path prefix', () => {
            expect(resolveEsp32ControlBaseUrl('http://192.168.1.10:81/stream', 'http://192.168.1.10:8080/')).toBe(
                'http://192.168.1.10:8080'
            )
            expect(resolveEsp32ControlBaseUrl('http://192.168.1.10:81/stream', 'http://printer.local/esp32/')).toBe(
                'http://printer.local/esp32'
            )
        })

        it('returns null for malformed or non-http URLs', () => {
            expect(resolveEsp32ControlBaseUrl('http://192.168.1.10:81/stream', 'not a url')).toBeNull()
            expect(resolveEsp32ControlBaseUrl('http://192.168.1.10:81/stream', 'javascript:alert(1)')).toBeNull()
            expect(resolveEsp32ControlBaseUrl('not a url')).toBeNull()
        })

        it('maps stream port 81 to default HTTP port', () => {
            expect(resolveEsp32ControlBaseUrl('http://192.168.1.10:81/')).toBe('http://192.168.1.10')
        })

        it('keeps origin for streams on the default port', () => {
            expect(resolveEsp32ControlBaseUrl('http://cam.local/stream')).toBe('http://cam.local')
        })
    })

    describe('buildEsp32ControlUrl', () => {
        it('builds esp32-cam-webserver control query with or without path prefix', () => {
            expect(buildEsp32ControlUrl('http://192.168.1.10', 'lamp', 100)).toBe(
                'http://192.168.1.10/control?var=lamp&val=100'
            )
            expect(buildEsp32ControlUrl('http://printer.local/esp32', 'lamp', 50)).toBe(
                'http://printer.local/esp32/control?var=lamp&val=50'
            )
        })
    })
})
