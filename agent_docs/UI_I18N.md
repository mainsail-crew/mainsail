# UI & Internationalization

## Vuetify

Use Vuetify 2 utility classes instead of custom CSS.

Documentation: [Vuetify 2 Spacing](https://v2.vuetifyjs.com/en/styles/spacing/) | [Flex](https://v2.vuetifyjs.com/en/styles/flex/) | [Typography](https://v2.vuetifyjs.com/en/styles/text-and-typography/)

## Icons

Import icons from `@mdi/js`.
Assign to class property and use in template.

Icon search: [Material Design Icons](https://pictogrammers.com/library/mdi/)

## Internationalization

All UI text must use `$t()` for localization.

ESLint reports hardcoded text in templates, but not in scripts (e.g. toast messages).
Text that is the same in every language, such as units or product names, belongs in `BARE_STRINGS` in `eslint.config.mjs`. Do not add other text there.

Use one key per sentence, with placeholders for values. Word order differs between languages.

Documentation: [vue-i18n](https://kazupon.github.io/vue-i18n/)

### Locale Files

Location: `src/locales/`
Format: JSON with sorted keys. `npm run format` sorts them.

### Adding New Strings

1. Add the key to `en.json`
2. Run `npm run format`
