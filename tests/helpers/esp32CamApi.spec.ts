import { describe, expect, it } from 'vitest'
import { buildEsp32ControlUrl, resolveEsp32ControlBaseUrl } from '@/helpers/esp32CamApi'

describe('esp32CamApi', () => {
    describe('resolveEsp32ControlBaseUrl', () => {
        it('uses explicit control_url when provided', () => {
            expect(
                resolveEsp32ControlBaseUrl('http://192.168.1.10:81/stream', 'http://192.168.1.10:8080/')
            ).toBe('http://192.168.1.10:8080')
        })

        it('maps stream port 81 to default HTTP port', () => {
            expect(resolveEsp32ControlBaseUrl('http://192.168.1.10:81/')).toBe('http://192.168.1.10')
        })

        it('keeps origin for streams on the default port', () => {
            expect(resolveEsp32ControlBaseUrl('http://cam.local/stream')).toBe('http://cam.local')
        })
    })

    describe('buildEsp32ControlUrl', () => {
        it('builds esp32-cam-webserver control query', () => {
            expect(buildEsp32ControlUrl('http://192.168.1.10', 'lamp', 100)).toBe(
                'http://192.168.1.10/control?var=lamp&val=100'
            )
        })
    })
})