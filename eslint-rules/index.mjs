import classComponent from './class-component.mjs'
import mdiJsIcons from './mdi-js-icons.mjs'

/** Project conventions as code. The messages are the documentation, so they must say how to fix the problem. */
export default {
    meta: { name: 'mainsail' },
    rules: {
        'class-component': classComponent,
        'mdi-js-icons': mdiJsIcons,
    },
}
