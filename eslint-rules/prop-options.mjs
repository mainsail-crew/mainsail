import {
    checkBlankLine,
    checkDeclaration,
    declarationMessages,
    findDecorator,
    findOption,
    hasComments,
    optionName,
} from './utils.mjs'

/** Defaults that must be part of the type of the prop */
const EMPTY_TYPES = new Map([
    ['null', 'TSNullKeyword'],
    ['undefined', 'TSUndefinedKeyword'],
])

/** `string | null`, `any` and `unknown` contain 'TSNullKeyword'. An alias is not resolved. */
const containsType = (type, name) =>
    [name, 'TSAnyKeyword', 'TSUnknownKeyword'].includes(type?.type) ||
    (type?.type === 'TSUnionType' && type.types.some((part) => containsType(part, name)))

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
            requiredLiteral: 'Write `required: true`, or remove `required` and add a `default`.',
            requiredFalse: 'Remove `required: false`. A prop with a `default` is always optional.',
            requiredWithDefault: 'Use either `required: true` or a `default`. A required prop does not need a default.',
            emptyDefault: 'The default is `{{value}}`, so add `| {{value}}` to the type of the prop.',
            ...declarationMessages,
        },
    },
    create(context) {
        const { sourceCode } = context

        /** Writes the options without `required`. */
        const replaceRequired = (options, addition) => (fixer) => {
            // `...options` or `[name]` can contain `required` or `default`, so a fix could change the behavior
            const hasUnknownName = options.properties.some((property) => optionName(property) === null)
            if (hasUnknownName || hasComments(sourceCode, options.range)) return null

            const kept = options.properties
                .filter((property) => optionName(property) !== 'required')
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
            if (required && typeof required.value.value !== 'boolean') {
                context.report({ node: required, messageId: 'requiredLiteral' })
                return
            }

            const isRequired = required?.value.value === true
            const defaultOption = findOption(options, 'default')

            if (isRequired && defaultOption) {
                context.report({ node: defaultOption, messageId: 'requiredWithDefault' })
                return
            }

            if (!isRequired && !defaultOption) {
                // Vue already sets a missing Boolean prop to false. The default only changes an explicit `undefined`.
                const fix = type.value.name === 'Boolean' ? replaceRequired(options, 'default: false') : null
                context.report({ node: decorator, messageId: 'missingDefault', fix })
                return
            }

            if (required && !isRequired)
                context.report({ node: required, messageId: 'requiredFalse', fix: replaceRequired(options) })

            const value = defaultOption && sourceCode.getText(defaultOption.value)
            const emptyType = EMPTY_TYPES.get(value)
            if (emptyType && !containsType(node.typeAnnotation?.typeAnnotation, emptyType))
                context.report({ node: node.key, messageId: 'emptyDefault', data: { value } })
        }

        return {
            PropertyDefinition(node) {
                const decorator = findDecorator(node, 'Prop')
                if (!decorator) return

                checkOptions(node, decorator)
                checkDeclaration(context, node, 'Prop')
                checkBlankLine(context, node, 'Prop')
            },
        }
    },
}
