import classComponent from './class-component.mjs'
import cleanupSideEffects from './cleanup-side-effects.mjs'
import mdiJsIcons from './mdi-js-icons.mjs'
import propOptions from './prop-options.mjs'
import refDeclaration from './ref-declaration.mjs'

/** Project conventions as code. The messages are the documentation, so they must say how to fix the problem. */
export default {
    meta: { name: 'mainsail' },
    rules: {
        'class-component': classComponent,
        'cleanup-side-effects': cleanupSideEffects,
        'mdi-js-icons': mdiJsIcons,
        'prop-options': propOptions,
        'ref-declaration': refDeclaration,
    },
}
