import Vue from 'vue'
import VueI18n from 'vue-i18n'

Vue.use(VueI18n)

const locale = (import.meta.env.VUE_APP_I18N_LOCALE as string) || 'en'

const i18n = new VueI18n({
    locale,
    fallbackLocale: (import.meta.env.VUE_APP_I18N_FALLBACK_LOCALE as string) || 'en',
    messages: {},
    warnHtmlInMessage: 'off',
})

export default i18n

export async function setAndLoadLocale(lang: string) {
    const fallback = i18n.fallbackLocale
    if (typeof fallback === 'string' && fallback !== lang && !i18n.availableLocales.includes(fallback)) {
        const messages = await import(`../locales/${fallback}.json`)
        i18n.setLocaleMessage(fallback, messages.default)
    }

    const locales = await import(`../locales/${lang}.json`)
    i18n.setLocaleMessage(lang, locales.default)
    i18n.locale = lang
    return locales
}
