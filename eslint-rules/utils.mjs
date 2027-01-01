/** Names of the decorators on a class or class member: `@Prop({...})` and `@Component` both work. */
export const decoratorNames = (node) =>
    (node.decorators ?? []).map(({ expression }) => expression.callee?.name ?? expression.name)

export const findDecorator = (node, name) =>
    (node.decorators ?? []).find(({ expression }) => (expression.callee?.name ?? expression.name) === name)

/** `{ name: 1 }` and `{ 'name': 1 }` -> 'name'. It is null for `{ [name]: 1 }` and `{ ...name }`. */
export const optionName = ({ key, computed }) => (computed ? null : (key?.name ?? key?.value ?? null))

export const findOption = (options, name) => options.properties.find((property) => optionName(property) === name)

/** Messages of checkDeclaration() and checkBlankLine() */
export const declarationMessages = {
    declaration:
        'Write `readonly {{name}}!: Type` on the line where `@{{decorator}}()` ends, without `declare`, `?`, `public`, `protected`, `private` or an initial value.',
    blankLine: 'Remove the blank line between the `@{{decorator}}()` declarations.',
}

export const hasComments = (sourceCode, [start, end]) =>
    sourceCode.getAllComments().some(({ range }) => range[0] >= start && range[1] <= end)

/** The name of a class member as it is written: `name`, `'name'` or `[NAME]` */
export const keyText = (sourceCode, { key, computed }) =>
    computed ? `[${sourceCode.getText(key)}]` : sourceCode.getText(key)

/** Checks for `@Decorator() readonly name!: Type`. */
export const checkDeclaration = (context, node, decorator) => {
    const { sourceCode } = context
    const name = keyText(sourceCode, node)
    const end = node.typeAnnotation?.range[0]
    // everything between the decorator and the type
    const range = [node.decorators.at(-1).range[1], end ?? node.range[1]]
    const expected = ` readonly ${name}!`
    if (end && !node.value && sourceCode.text.slice(...range) === expected) return

    // TypeScript does not allow `!` together with an initial value, and a fix must not remove the value
    const canFix = end && !node.value && !hasComments(sourceCode, range)
    context.report({
        node: node.key,
        messageId: 'declaration',
        data: { name, decorator },
        fix: canFix ? (fixer) => fixer.replaceTextRange(range, expected) : null,
    })
}

/** Declarations with the same decorator are one block. Only a comment can separate them into groups. */
export const checkBlankLine = (context, node, decorator) => {
    const members = node.parent.body
    const previous = members[members.indexOf(node) - 1]
    if (!previous || !findDecorator(previous, decorator)) return

    const range = [previous.range[1], node.range[0]]
    const gap = context.sourceCode.text.slice(...range)
    if (!/^\s*\n\s*\n\s*$/.test(gap)) return

    const fix = (fixer) => fixer.replaceTextRange(range, gap.slice(gap.lastIndexOf('\n')))
    context.report({ node, messageId: 'blankLine', data: { decorator }, fix })
}
