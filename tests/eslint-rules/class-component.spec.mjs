import { component, errors, run, vue } from './helpers.mjs'

run('class-component', {
    valid: [
        vue(component('')),
        { filename: 'Foo.vue', code: '<template><div /></template>' },
        { filename: 'foo.ts', code: 'export default {}' },
    ],
    invalid: [
        { ...vue('export default {}'), errors: errors('classComponent') },
        { ...vue('export default defineComponent({})'), errors: errors('classComponent') },
        { ...vue('export default class Foo {}'), errors: errors('classComponent') },
        { ...vue('const a = 1', '<div />', 'setup lang="ts"'), errors: errors('classComponent') },
    ],
})
