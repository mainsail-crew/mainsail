import { component, errors, run, vue } from './helpers.mjs'

run('mdi-js-icons', {
    valid: [
        vue(component('mdiCheck = mdiCheck'), '<v-icon>{{ mdiCheck }}</v-icon>'),
        vue(component('count = 1'), '<i class="x" :title="`a ${b}`" />'),
    ],
    invalid: [
        { ...vue(component(''), '<v-icon>mdi-check</v-icon>'), errors: errors('icon') },
        { ...vue(component(''), '<panel icon="mdi-check" />'), errors: errors('icon') },
        { ...vue(component(''), `<panel :icon="'mdi-check'" />`), errors: errors('icon') },
        { ...vue(component(''), '<panel :icon="`mdi-${name}`" />'), errors: errors('icon') },
        { ...vue(component("icon = 'mdi-check'")), errors: errors('icon') },
        { filename: 'foo.ts', code: "const icon = 'mdi-check'", errors: errors('icon') },
    ],
})
