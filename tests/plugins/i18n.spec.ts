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

    // the missing translation is intended
    i18n.silentTranslationWarn = true
    i18n.setLocaleMessage('de', {})
    await vi.waitFor(() => expect(i18n.t('SelectPrinterDialog.PathInvalid')).toBe(en.SelectPrinterDialog.PathInvalid))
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

    await vi.waitFor(() => expect(error).toHaveBeenCalledOnce())
    expect(i18n.locale).toBe('de')
    expect(i18n.t('Settings.Edit')).toBe(de.Settings.Edit)
})

it('rejects if the requested locale cannot be loaded', async () => {
    const { default: i18n, setAndLoadLocale } = await import('@/plugins/i18n')

    await expect(setAndLoadLocale('unknown')).rejects.toThrow()
    expect(i18n.locale).toBe('en')
})

it('updates the texts when the fallback locale is loaded later', async () => {
    let finishLoading = () => {}
    const loading = new Promise<void>((resolve) => (finishLoading = resolve))
    vi.doMock('@/locales/en.json', async () => {
        await loading
        return { default: { OnlyInFallback: 'fallback text' } }
    })

    const { default: i18n, setAndLoadLocale } = await import('@/plugins/i18n')
    const { default: Vue } = await import('vue')

    // the missing translation is intended
    i18n.silentTranslationWarn = true
    await setAndLoadLocale('de')
    const vm = new Vue({ i18n, computed: { text: (): string => i18n.t('OnlyInFallback').toString() } })
    expect(vm.text).toBe('OnlyInFallback')

    finishLoading()
    await vi.waitFor(() => expect(vm.text).toBe('fallback text'))
})
