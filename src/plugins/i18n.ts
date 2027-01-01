import Vue from 'vue'
import VueI18n from 'vue-i18n'

Vue.use(VueI18n)

const locale = (import.meta.env.VUE_APP_I18N_LOCALE as string) || 'en'

const fallbackLocale = (import.meta.env.VUE_APP_I18N_FALLBACK_LOCALE as string) || 'en'

const i18n = new VueI18n({
    locale,
    fallbackLocale,
    messages: {},
    warnHtmlInMessage: 'off',
})

export default i18n

async function loadLocale(lang: string): Promise<void> {
    if (lang in i18n.messages) return

    const locale = await import(`../locales/${lang}.json`)
    i18n.setLocaleMessage(lang, locale.default)
}

export async function setAndLoadLocale(lang: string): Promise<void> {
    // Without the fallback, missing translations are shown as their key. Don't wait for it, because the
    // app starts after this function and the texts update as soon as the fallback is loaded.
    loadLocale(fallbackLocale).catch((e) => {
        window.console.error(`[i18n] Failed to load the fallback locale "${fallbackLocale}"`, e)
    })

    await loadLocale(lang)
    i18n.locale = lang
}
