import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import Vue from 'vue'
import { AxiosError, type AxiosResponse } from 'axios'
import { actions as guiActions } from '@/store/gui/actions'
import { actions as maintenanceActions } from '@/store/gui/maintenance/actions'

vi.mock('@/plugins/i18n', () => ({ default: { t: (key: string) => key } }))

const get = vi.fn()

const httpError = (status: number) =>
    new AxiosError('Request failed', undefined, undefined, undefined, { status } as AxiosResponse)

const guiDefaults = () => (guiActions.getDefaults as unknown as () => Promise<unknown>)()
const maintenanceDefaults = () => (maintenanceActions.getDefaults as unknown as () => Promise<object>)()

describe('theme defaults', () => {
    const originalHttp = Vue.$http

    beforeEach(() => {
        get.mockReset()
        Vue.$http = { get } as unknown as typeof Vue.$http
        vi.stubGlobal('window', { console: { error: vi.fn(), debug: vi.fn() } })
    })

    afterEach(() => {
        Vue.$http = originalHttp
        vi.unstubAllGlobals()
    })

    it('loads the default.json', async () => {
        get.mockResolvedValue({ data: { uiSettings: { primary: '#fff' } } })

        await expect(guiDefaults()).resolves.toEqual({ uiSettings: { primary: '#fff' } })
        expect(get).toHaveBeenCalledWith(expect.stringMatching(/^\/server\/files\/config\/\.theme\/default\.json/))
    })

    it('has no defaults without a default.json', async () => {
        get.mockRejectedValue(httpError(404))

        await expect(guiDefaults()).resolves.toEqual({})
    })

    it('fails if the default.json is not readable', async () => {
        get.mockRejectedValueOnce(httpError(401)).mockResolvedValueOnce({ data: '{ invalid' })

        await expect(guiDefaults()).rejects.toThrow('Request failed')
        await expect(guiDefaults()).rejects.toThrow('invalid JSON')
    })

    it('loads the maintenance.json and falls back to the init entry', async () => {
        get.mockResolvedValueOnce({ data: { entries: [{ name: 'Clean nozzle' }] } })
        get.mockRejectedValueOnce(httpError(404))

        expect(Object.values(await maintenanceDefaults())).toEqual([{ name: 'Clean nozzle' }])
        expect(Object.values(await maintenanceDefaults())).toEqual([{ name: 'MAINTENANCE_INIT' }])
    })
})
