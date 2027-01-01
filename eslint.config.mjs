import { fileURLToPath } from 'node:url'
import { includeIgnoreFile } from 'eslint/config'
import eslint from '@eslint/js'
import pluginVue from 'eslint-plugin-vue'
import { defineConfigWithVueTs, vueTsConfigs } from '@vue/eslint-config-typescript'
import eslintConfigPrettier from 'eslint-config-prettier'
import pluginJsonc from 'eslint-plugin-jsonc'
import pluginPlaywright from 'eslint-plugin-playwright'
import globals from 'globals'
import mainsail from './eslint-rules/index.mjs'

// Text that is the same in every language: units, axes, product names, G-code commands, symbols and examples.
// ESLint removes these strings from the text and reports what is left, so keep entries specific.
const BARE_STRINGS = [
    ...'mm³/s mm/s mm m s °C % RPM /s x v X Y Z H XY QGL Z-TILT CW CCW TD UUID ABS'.split(' '),
    ...'Klipper Moonraker Mainsail Libcamera V4L2'.split(' '),
    ...'@ ~ = - + / : , . ( ) [ ] | • # * & < > ? ! · – — − ∞ &infin; &minus;'.split(' '),
    ...['BED TILT CALIBRATE', 'BED SCREWS ADJUST', 'DELTA CALIBRATE', 'SCREWS TILT CALCULATE'],
    ...['~/printer_data/logs/moonraker.log', 'https://docs.mainsail.xyz/remotemode'],
    '/^\\d+$/', // plain numbers
    '/^[a-z]+(_[a-z]+)+$/', // Klipper option names, e.g. tool_stn
]

export default defineConfigWithVueTs(
    includeIgnoreFile(fileURLToPath(new URL('.gitignore', import.meta.url))),
    {
        ignores: [
            'src/types/vuex/',
            'src/plugins/codemirror/lezer/*.parser.ts',
            'src/plugins/codemirror/lezer/*.terms.ts',
        ],
    },

    eslint.configs.recommended,
    ...pluginVue.configs['flat/vue2-recommended'],

    // TypeScript setup
    // base = parser setup for .ts and .vue files
    // eslintRecommended = disables core ESLint rules that conflict with TS
    vueTsConfigs.base,
    vueTsConfigs.eslintRecommended,
    vueTsConfigs.recommended,

    {
        languageOptions: {
            globals: {
                ...globals.browser,
                ...globals.es2021,
            },
        },
    },

    {
        files: ['scripts/**/*.js'],
        languageOptions: {
            globals: globals.node,
        },
    },

    {
        files: ['**/*.vue'],
        rules: {
            'vue/no-v-html': 'off',
            'vue/block-order': 'off',
            'vue/no-v-text-v-html-on-component': 'off',
            'vue/valid-v-slot': ['error', { allowModifiers: true }],
        },
    },

    {
        files: ['src/**/*.{ts,vue}'],
        rules: {
            // Debug output goes through a prefixed log method, which uses window.console.log.
            'no-console': ['error', { allow: ['warn', 'error', 'info', 'debug'] }],
            'no-restricted-imports': [
                'error',
                { patterns: [{ group: ['../*'], message: "Use the '@/' alias, e.g. '@/store/types'." }] },
            ],
        },
    },

    {
        files: ['src/**/*.vue'],
        rules: {
            'vue/block-lang': ['error', { script: { lang: 'ts' } }],
            'vue/no-bare-strings-in-template': [
                'error',
                {
                    allowlist: BARE_STRINGS,
                    attributes: {
                        '/.+/': ['title', 'label', 'hint', 'placeholder', 'suffix', 'alt', 'aria-label'],
                    },
                },
            ],
        },
    },

    {
        // vite.config.ts loads these files before the '@/' alias exists.
        files: ['src/plugins/build-*.ts'],
        rules: { 'no-restricted-imports': 'off' },
    },

    {
        files: ['src/**/*.{ts,vue}'],
        plugins: { mainsail },
        rules: {
            'mainsail/class-component': 'error',
            'mainsail/cleanup-side-effects': 'error',
            'mainsail/mdi-js-icons': 'error',
            'mainsail/prop-options': 'error',
            'mainsail/ref-declaration': 'error',
        },
    },

    {
        ...pluginPlaywright.configs['flat/recommended'],
        files: ['e2e/**/*.ts'],
    },

    ...pluginJsonc.configs['flat/base'],
    {
        files: ['src/locales/*.json'],
        rules: {
            'jsonc/no-dupe-keys': 'error',
            'jsonc/sort-keys': ['error', 'asc', { caseSensitive: false, natural: false }],
        },
    },

    // Prettier must be last (disables conflicting rules)
    eslintConfigPrettier
)
