import { afterEach, expect, it, vi } from 'vitest'
import de from '@/locales/de.json'
import en from '@/locales/en.json'

afterEach(() => {
    vi.doUnmock('@/locales/en.json')
    vi.unstubAllGlobals()
    vi.resetModules()
})

it('loads the fallback locale for missing translations', async () => {
    const { default: i18n, setAndLoadLocale } = await import('@/plugins/i18n')
    await setAndLoadLocale('de')

    expect(i18n.locale).toBe('de')
    expect(i18n.t('Settings.Edit')).toBe(de.Settings.Edit)

    i18n.setLocaleMessage('de', {})
    expect(i18n.t('SelectPrinterDialog.PathInvalid')).toBe(en.SelectPrinterDialog.PathInvalid)
})

it('activates the locale if the fallback locale cannot be loaded', async () => {
    vi.doMock('@/locales/en.json', () => {
        throw new Error('offline')
    })

    const { default: i18n, setAndLoadLocale } = await import('@/plugins/i18n')
    // Vue reads more properties of the window, so stub it after the import
    const error = vi.fn()
    vi.stubGlobal('window', { console: { error } })
    await setAndLoadLocale('de')

    expect(error).toHaveBeenCalledOnce()
    expect(i18n.locale).toBe('de')
    expect(i18n.t('Settings.Edit')).toBe(de.Settings.Edit)
})

it('rejects if the requested locale cannot be loaded', async () => {
    const { default: i18n, setAndLoadLocale } = await import('@/plugins/i18n')

    await expect(setAndLoadLocale('unknown')).rejects.toThrow()
    expect(i18n.locale).toBe('en')
})
