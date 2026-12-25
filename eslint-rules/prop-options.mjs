const findDecorator = (node, name) =>
    (node.decorators ?? []).find(({ expression }) => (expression.callee?.name ?? expression.name) === name)

const isComplete = (options) => {
    if (options?.type !== 'ObjectExpression') return false

    const value = (name) => options.properties.find(({ key }) => key?.name === name)?.value
    const type = value('type')
    if (!type) return false

    // Vue sets a missing Boolean prop to false
    return type.name === 'Boolean' || value('required')?.value === true || value('default') !== undefined
}

export default {
    meta: {
        type: 'suggestion',
        schema: [],
        messages: {
            options:
                '@Prop needs a runtime `type` and either `required: true` or a `default`: `@Prop({ type: String, required: true }) readonly title!: string`. Only `Boolean` props work without the second part.',
        },
    },
    create(context) {
        return {
            PropertyDefinition(node) {
                const decorator = findDecorator(node, 'Prop')
                if (!decorator || isComplete(decorator.expression.arguments?.[0])) return

                context.report({ node: decorator, messageId: 'options' })
            },
        }
    },
}
