# Architecture

**Stack:** Vue 2.7, Vuetify 2, Vuex 3, TypeScript (strict), Vite

Components are in `src/components/`, grouped by feature. Reusable mixins are in `src/components/mixins/`, pages in `src/pages/`.

## Vuex Store Modules

The modules in `src/store/` are typed. TypeScript doesn't report these mistakes:

- Declare getters, actions and mutations with `satisfies`, e.g. `export const actions = { ... } satisfies ActionTree<ModuleState, RootState, typeof mutations>`. A type annotation (`actions: ActionTree<...>`) discards the inferred types.
- Add a type to every payload. Otherwise it is `any`.
- Check the names and payloads of local `dispatch` calls in actions yourself. Only calls with `{ root: true }` are typed.

Add new modules to `getterTypes.ts`, `actionTypes.ts` and `mutationTypes.ts` in `src/store/`.
