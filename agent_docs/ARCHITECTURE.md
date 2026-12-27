# Architecture

**Stack:** Vue 2.7, Vuetify 2, Vuex 3, TypeScript (strict), Vite

## Project Structure

| Directory                | Purpose                                                                             |
| ------------------------ | ----------------------------------------------------------------------------------- |
| `src/components/`        | Vue components by feature (dialogs/, panels/, inputs/, webcams/, console/, charts/) |
| `src/components/mixins/` | Reusable Vue mixins                                                                 |
| `src/pages/`             | Page components (Dashboard, Console, Files, Settings)                               |
| `src/store/`             | Vuex modules                                                                        |
| `src/plugins/`           | Vue plugins and utilities                                                           |
| `src/locales/`           | Translation JSON files                                                              |
| `src/types/`             | TypeScript type definitions                                                         |

## Vuex Store Modules

Getters, actions and mutations are typed. The types are inferred from the modules in `src/store/getterTypes.ts`, `src/store/actionTypes.ts` and `src/store/mutationTypes.ts`:

- Declare them with `satisfies`. A type annotation (`getters: GetterTree<...>`) would discard the inferred types.
  - `export const getters = { ... } satisfies GetterTree<ModuleState, RootState>`
  - `export const mutations = { ... } satisfies MutationTree<ModuleState>`
  - `export const actions = { ... } satisfies ActionTree<ModuleState, RootState, typeof mutations>`
- Add new store modules to `RootGetters`, `RootActions` and `RootMutations` in these files.
- Always add a type to the payload. A payload without a type is `any` and is not checked.

| Call                                                            | Checked                       |
| --------------------------------------------------------------- | ----------------------------- |
| `$store.dispatch` and `$store.commit` in components             | Name, payload and return type |
| `commit` in actions                                             | Name and payload              |
| `dispatch('module/action', payload, { root: true })` in actions | Name, payload and return type |
| `dispatch('ownAction')` in actions                              | Nothing                       |

Local `dispatch` calls can't be typed, because the type of the actions would depend on itself. TypeScript doesn't report a wrong local name, or the name of another module without `{ root: true }`.

If an action has no payload, use `undefined` instead of `null`: `dispatch('server/init', undefined, { root: true })`.

### `src/store/socket/`

WebSocket connection state

### `src/store/server/`

Moonraker API state with submodules:

- `announcements/` - Server announcements
- `history/` - Print history and statistics
- `jobQueue/` - Print job queue
- `power/` - Power device management
- `sensor/` - Sensor data
- `spoolman/` - Filament spool management
- `timelapse/` - Timelapse recording
- `updateManager/` - Software updates

### `src/store/printer/`

Printer state (temperatures, toolhead, extruders)

### `src/store/gui/`

UI state with submodules:

- `console/` - Console settings
- `gcodehistory/` - G-code command history
- `heightmap/` - Bed mesh visualization
- `macros/` - Macro management
- `maintenance/` - Maintenance tracking
- `miscellaneous/` - Misc UI settings
- `navigation/` - Navigation state
- `notifications/` - UI notifications
- `presets/` - Temperature presets
- `reminders/` - User reminders
- `remoteprinters/` - Multi-printer config
- `webcams/` - Webcam configuration

### `src/store/files/`

File browser state

### `src/store/farm/`

Multi-printer management

### `src/store/editor/`

Config file editor state

### `src/store/gcodeviewer/`

G-code viewer state
