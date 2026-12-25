import { expect, it } from 'vitest'
import i18n, { setAndLoadLocale } from '@/plugins/i18n'
import de from '@/locales/de.json'
import en from '@/locales/en.json'

it('loads the fallback locale for missing translations', async () => {
    await setAndLoadLocale('de')

    expect(i18n.locale).toBe('de')
    expect(i18n.t('Settings.Edit')).toBe(de.Settings.Edit)

    i18n.setLocaleMessage('de', {})
    expect(i18n.t('SelectPrinterDialog.PathInvalid')).toBe(en.SelectPrinterDialog.PathInvalid)
})
