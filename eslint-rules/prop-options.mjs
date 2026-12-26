const findDecorator = (node, name) =>
    (node.decorators ?? []).find(({ expression }) => (expression.callee?.name ?? expression.name) === name)

const findOption = (options, name) => options.properties.find(({ key }) => key?.name === name)

const isNullLiteral = (node) => node?.type === 'Literal' && node.raw === 'null'

/** `string | null`. An alias that contains null is not resolved. */
const allowsNull = (type) =>
    type?.type === 'TSNullKeyword' || (type?.type === 'TSUnionType' && type.types.some(allowsNull))

/** One form for all props: `@Prop({ type: String, default: '' }) readonly title!: string` */
export default {
    meta: {
        type: 'suggestion',
        fixable: 'code',
        schema: [],
        messages: {
            type: '@Prop needs an object with a runtime `type`: `@Prop({ type: String, required: true }) readonly title!: string`.',
            missingDefault:
                'An optional prop needs a `default`. Add one, e.g. `default: null` (or `default: false` for `Boolean`), or set `required: true`.',
            requiredFalse: 'Remove `required: false`. A prop with a `default` is always optional.',
            requiredWithDefault: 'Use either `required: true` or a `default`. A required prop does not need a default.',
            nullType: 'The default is `null`, so add `| null` to the type of the prop.',
            declaration:
                'Write `readonly {{name}}!: Type` on the line where `@Prop()` ends, without `declare`, `?`, `public`, `protected` or `private`.',
            blankLine: 'Remove the blank line between the props.',
        },
    },
    create(context) {
        const { sourceCode } = context

        const hasComments = ([start, end]) =>
            sourceCode.getAllComments().some(({ range }) => range[0] >= start && range[1] <= end)

        /** Writes the options without `required`. */
        const replaceRequired = (options, addition) => (fixer) => {
            if (hasComments(options.range)) return null

            const kept = options.properties
                .filter(({ key }) => key?.name !== 'required')
                .map((property) => sourceCode.getText(property))
            if (addition) kept.push(addition)

            return fixer.replaceText(options, `{ ${kept.join(', ')} }`)
        }

        const checkOptions = (node, decorator) => {
            const options = decorator.expression.arguments?.[0]
            const type = options?.type === 'ObjectExpression' && findOption(options, 'type')
            if (!type) {
                context.report({ node: decorator, messageId: 'type' })
                return
            }

            const required = findOption(options, 'required')
            const isRequired = required?.value.value === true
            const defaultOption = findOption(options, 'default')

            if (isRequired && defaultOption) {
                context.report({ node: defaultOption, messageId: 'requiredWithDefault' })
                return
            }

            if (!isRequired && !defaultOption) {
                // Vue already sets a missing Boolean prop to false, so this default does not change the behavior
                const fix = type.value.name === 'Boolean' ? replaceRequired(options, 'default: false') : null
                context.report({ node: decorator, messageId: 'missingDefault', fix })
                return
            }

            if (required && !isRequired)
                context.report({ node: required, messageId: 'requiredFalse', fix: replaceRequired(options) })

            if (isNullLiteral(defaultOption?.value) && !allowsNull(node.typeAnnotation?.typeAnnotation))
                context.report({ node: node.key, messageId: 'nullType' })
        }

        const checkDeclaration = (node) => {
            const { name } = node.key
            const end = node.typeAnnotation?.range[0]
            // everything between the decorator and the type
            const range = [node.decorators.at(-1).range[1], end ?? node.range[1]]
            const expected = ` readonly ${name}!`
            if (end && sourceCode.text.slice(...range) === expected) return

            const fix = (fixer) => (end && !hasComments(range) ? fixer.replaceTextRange(range, expected) : null)
            context.report({ node: node.key, messageId: 'declaration', data: { name }, fix })
        }

        /** Props are one block. Only a comment can separate them into groups. */
        const checkBlankLine = (node) => {
            const members = node.parent.body
            const previous = members[members.indexOf(node) - 1]
            if (!previous || !findDecorator(previous, 'Prop')) return

            const range = [previous.range[1], node.range[0]]
            const gap = sourceCode.text.slice(...range)
            if (!/^\s*\n\s*\n\s*$/.test(gap)) return

            const fix = (fixer) => fixer.replaceTextRange(range, gap.slice(gap.lastIndexOf('\n')))
            context.report({ node, messageId: 'blankLine', fix })
        }

        return {
            PropertyDefinition(node) {
                const decorator = findDecorator(node, 'Prop')
                if (!decorator) return

                checkOptions(node, decorator)
                checkDeclaration(node)
                checkBlankLine(node)
            },
        }
    },
}
