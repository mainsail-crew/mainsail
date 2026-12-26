import { decoratorNames } from './utils.mjs'

const GLOBAL_TARGETS = ['window', 'document']
const OBSERVERS = ['ResizeObserver', 'MutationObserver', 'IntersectionObserver']
// both functions clear both timer types
const CLEAR_TIMER = ['clearInterval', 'clearTimeout']
const RELEASE_OBSERVER = ['disconnect', 'unobserve']
const TYPE_WRAPPERS = ['TSAsExpression', 'TSNonNullExpression', 'ChainExpression']
const DESTROY_HOOK = 'beforeDestroy'
const ANY_EVENT = '*'

/** `foo()`, `window.foo()` -> 'foo' */
const calleeName = ({ callee }) => callee.name ?? callee.property?.name

/** `this.foo as number`, `this.foo!` -> `this.foo` */
const unwrap = (node) => (TYPE_WRAPPERS.includes(node?.type) ? unwrap(node.expression) : node)

/** `this.foo` -> 'foo' */
const thisProperty = (node) => {
    const target = unwrap(node)
    if (target?.type !== 'MemberExpression' || target.object.type !== 'ThisExpression') return null

    return target.property.name ?? null
}

/** The property that stores a new timer or observer: `this.foo = setInterval()` or `foo = new ResizeObserver()`. */
const storedIn = (node) => {
    const { parent } = node
    if (TYPE_WRAPPERS.includes(parent.type)) return storedIn(parent)
    if (parent.type === 'AssignmentExpression') return thisProperty(parent.left)
    if (parent.type === 'PropertyDefinition') return parent.key.name ?? null

    return null
}

/** Names the target and event of a listener on window or document: 'window:resize', or 'window:*' for a variable. */
const listenerKey = ({ callee, arguments: [event] }) => {
    const target = callee.object?.name
    if (!GLOBAL_TARGETS.includes(target)) return null

    return `${target}:${event?.type === 'Literal' ? event.value : ANY_EVENT}`
}

/** `{ once: true }` and `{ signal }` remove the listener without a call. */
const removesItself = ({ arguments: [, , options] }) =>
    options?.type === 'ObjectExpression' &&
    options.properties.some(
        ({ key, value }) => key?.name === 'signal' || (key?.name === 'once' && value.value === true)
    )

const isListenerRemoved = (key, removed) => {
    const [target, event] = key.split(':')
    if (event === ANY_EVENT) return [...removed].some((other) => other.startsWith(`${target}:`))

    return removed.has(key) || removed.has(`${target}:${ANY_EVENT}`)
}

/** What a class member releases, and the members it uses. */
const createMember = () => ({ uses: new Set(), timers: new Set(), observers: new Set(), listeners: new Set() })

/** The destroy hook and all members it uses, directly or through other members. */
const membersOnDestroy = (members) => {
    const reached = new Set([DESTROY_HOOK])
    // a Set also iterates over the names that are added in the loop
    for (const name of reached) members.get(name)?.uses.forEach((used) => reached.add(used))

    return [...reached].flatMap((name) => members.get(name) ?? [])
}

/**
 * Timers, observers and global listeners must be released in `beforeDestroy()` or in a method of the same class that
 * it uses. Timers and observers must be stored in a property, because `beforeDestroy()` can't reach them otherwise.
 */
export default {
    meta: {
        type: 'problem',
        schema: [],
        messages: {
            leak: 'This outlives the component. Release it with `{{cleanup}}` in `beforeDestroy()`.',
        },
    },
    create(context) {
        let component = null

        /** The class member that contains the node. */
        const memberOf = (node) => {
            const path = context.sourceCode.getAncestors(node)
            const name = path[path.indexOf(component.body) + 1]?.key?.name
            if (!component.members.has(name)) component.members.set(name, createMember())

            return component.members.get(name)
        }

        const report = (node, cleanup) => context.report({ node, messageId: 'leak', data: { cleanup } })

        return {
            ClassDeclaration(node) {
                if (!decoratorNames(node).includes('Component')) return
                component = { body: node.body, members: new Map(), intervals: [], observers: [], listeners: [] }
            },
            MemberExpression(node) {
                const name = component && thisProperty(node)
                if (name) memberOf(node).uses.add(name)
            },
            CallExpression(node) {
                if (!component) return

                const name = calleeName(node)
                if (name === 'setInterval') component.intervals.push(node)
                if (CLEAR_TIMER.includes(name)) memberOf(node).timers.add(thisProperty(node.arguments[0]))
                if (RELEASE_OBSERVER.includes(name)) memberOf(node).observers.add(thisProperty(node.callee.object))

                const key = listenerKey(node)
                if (!key) return
                if (name === 'removeEventListener') memberOf(node).listeners.add(key)
                if (name === 'addEventListener' && !removesItself(node)) component.listeners.push({ node, key })
            },
            NewExpression(node) {
                if (component && OBSERVERS.includes(calleeName(node))) component.observers.push(node)
            },
            'ClassDeclaration:exit'(node) {
                if (node.body !== component?.body) return

                const released = membersOnDestroy(component.members)
                const isReleased = (type, node) => {
                    const property = storedIn(node)
                    return property !== null && released.some((member) => member[type].has(property))
                }
                const removed = new Set(released.flatMap(({ listeners }) => [...listeners]))

                for (const node of component.intervals) {
                    if (!isReleased('timers', node)) report(node, 'clearInterval()')
                }
                for (const node of component.observers) {
                    if (!isReleased('observers', node)) report(node, 'disconnect()')
                }
                for (const { node, key } of component.listeners) {
                    if (isListenerRemoved(key, removed)) continue
                    report(node, `${key.split(':')[0]}.removeEventListener()`)
                }
                component = null
            },
        }
    },
}
