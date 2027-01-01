import { decoratorNames } from './utils.mjs'

const isScriptSetup = (node) =>
    node.type === 'VElement' &&
    node.name === 'script' &&
    node.startTag.attributes.some(({ key }) => key.name === 'setup')

export default {
    meta: {
        type: 'problem',
        schema: [],
        messages: {
            classComponent:
                'Vue files must export a class component: `@Component export default class Foo extends Mixins(BaseMixin) {}` (vue-property-decorator). No Options API, no `<script setup>`.',
        },
    },
    create(context) {
        if (!context.filename.endsWith('.vue')) return {}

        return {
            Program() {
                const blocks = context.sourceCode.parserServices.getDocumentFragment?.()?.children ?? []
                const scriptSetup = blocks.find(isScriptSetup)
                if (scriptSetup) context.report({ loc: scriptSetup.startTag.loc, messageId: 'classComponent' })
            },
            ExportDefaultDeclaration(node) {
                const { declaration } = node
                if (declaration.type === 'ClassDeclaration' && decoratorNames(declaration).includes('Component')) return

                context.report({ node, messageId: 'classComponent' })
            },
        }
    },
}
