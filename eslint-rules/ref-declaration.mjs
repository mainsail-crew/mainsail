import { checkBlankLine, checkDeclaration, declarationMessages, findDecorator, hasComments, keyText } from './utils.mjs'

/** The runtime name of a class member, or null for a variable: `[NAME]` */
const propertyName = ({ key, computed }) => {
    if (key.type === 'Literal') return String(key.value)

    return computed ? null : key.name
}

/** One form for all refs: `@Ref() readonly video!: HTMLVideoElement`, with a matching `ref="video"` in the template */
export default {
    meta: {
        type: 'problem',
        fixable: 'code',
        schema: [],
        messages: {
            ...declarationMessages,
            optional:
                'Write `readonly {{name}}!: Type | undefined` instead of `{{name}}?`, or omit `undefined` if the element always exists when the ref is used.',
            redundantName: 'Remove the name from `@Ref()`. It is the same as the name of the property.',
            missingRef: 'The template has no `ref="{{ref}}"`, so this ref is always undefined.',
        },
    },
    create(context) {
        const refs = []
        const templateRefs = new Set()
        let hasDynamicRef = false

        const script = {
            PropertyDefinition(node) {
                const decorator = findDecorator(node, 'Ref')
                if (!decorator) return

                const { expression } = decorator
                const [argument] = expression.arguments ?? []
                const name = propertyName(node)
                const ref = argument ? argument.value : name

                // a name in a variable is unknown
                if (typeof ref === 'string') refs.push({ node, ref })

                if (argument && typeof ref === 'string' && ref === name) {
                    // without the closing bracket, so it does not touch the fix of the declaration
                    const range = [expression.callee.range[1], expression.range[1] - 1]
                    const fix = (fixer) =>
                        hasComments(context.sourceCode, range) ? null : fixer.replaceTextRange(range, '(')
                    context.report({ node: argument, messageId: 'redundantName', fix })
                }

                // the type must change too, so there is no fix
                if (node.optional) {
                    const data = { name: keyText(context.sourceCode, node) }
                    context.report({ node: node.key, messageId: 'optional', data })
                } else checkDeclaration(context, node, 'Ref')

                checkBlankLine(context, node, 'Ref')
            },
        }

        const template = {
            "VAttribute[directive=false][key.name='ref']"(node) {
                templateRefs.add(node.value?.value)
            },
            "VAttribute[directive=true][key.name.name='bind'][key.argument.name='ref']"() {
                hasDynamicRef = true
            },
            // the parser visits the template after the script
            "VElement[parent.type='VDocumentFragment']:exit"() {
                if (hasDynamicRef) return

                for (const { node, ref } of refs) {
                    if (templateRefs.has(ref)) continue
                    context.report({ node: node.key, messageId: 'missingRef', data: { ref } })
                }
            },
        }

        // only Vue files have a template
        const { defineTemplateBodyVisitor } = context.sourceCode.parserServices
        return defineTemplateBodyVisitor ? defineTemplateBodyVisitor(template, script) : script
    },
}
