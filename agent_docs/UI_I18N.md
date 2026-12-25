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
No hardcoded user-facing strings.

Documentation: [vue-i18n](https://kazupon.github.io/vue-i18n/)

### Locale Files

Location: `src/locales/`
Format: JSON

### Adding New Strings

Add new strings to `en.json` first.
