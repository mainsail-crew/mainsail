/** Names of the decorators on a class or class member: `@Prop({...})` and `@Component` both work. */
export const decoratorNames = (node) =>
    (node.decorators ?? []).map(({ expression }) => expression.callee?.name ?? expression.name)
