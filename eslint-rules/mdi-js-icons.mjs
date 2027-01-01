const ICON_FONT_NAME = /^\s*mdi-/

export default {
    meta: {
        type: 'problem',
        schema: [],
        messages: {
            icon: "The icon font is not installed, so this renders nothing. Import the path from '@mdi/js', assign it to a class property (`mdiCheck = mdiCheck`) and bind that property in the template.",
        },
    },
    create(context) {
        const check = (node, text) => {
            if (typeof text === 'string' && ICON_FONT_NAME.test(text))
                context.report({ loc: node.loc, messageId: 'icon' })
        }
        const expressions = {
            Literal: (node) => check(node, node.value),
            // `mdi-${name}`
            TemplateLiteral: (node) => check(node, node.quasis[0].value.cooked),
        }
        const { defineTemplateBodyVisitor } = context.sourceCode.parserServices
        if (!defineTemplateBodyVisitor) return expressions

        const text = (node) => check(node, node.value)
        return defineTemplateBodyVisitor({ ...expressions, VText: text, VLiteral: text }, expressions)
    },
}
