# Code Review

## How to Review

- Comment only when confidence >80% an issue exists
- One sentence per comment when possible
- Focus on changed files only
- Propose minimal fixes with line references
- Skip what ESLint already reports: unused variables and imports, raw `console.log`, parent imports (`../`), untranslated template text, and key order in locale files

## Checklist

### Code Quality ([CODE_STYLE.md](CODE_STYLE.md))

- [ ] TypeScript types explicit and correct
- [ ] No commented-out or unreachable code
- [ ] Early returns used (no deep nesting)
- [ ] Functions follow single responsibility
- [ ] Magic numbers replaced with named constants

### Vue Components ([VUE_TYPESCRIPT.md](VUE_TYPESCRIPT.md))

- [ ] Uses Vue Class Component syntax
- [ ] Class member order correct (`@Prop` → Data → Getters → `@Watch` → Lifecycle → Methods)
- [ ] `beforeDestroy` cleans up all resources
- [ ] Complex template logic extracted to computed properties

### UI & i18n ([UI_I18N.md](UI_I18N.md))

- [ ] UI text in scripts uses `$t()` (ESLint only checks templates)
- [ ] New strings added to `en.json`
- [ ] New `BARE_STRINGS` entries are the same in every language
- [ ] Vuetify utility classes preferred over custom CSS

### Performance

- [ ] `@Debounce(ms)` on inputs triggering API calls
- [ ] `throttle()` on resize handlers
