import { decoratorNames, findOption, optionName } from './utils.mjs'

const GLOBAL_TARGETS = ['window', 'document']
const OBSERVERS = ['ResizeObserver', 'MutationObserver', 'IntersectionObserver']
// both functions clear both timer types
const CLEAR_TIMER = ['clearInterval', 'clearTimeout']
const RELEASE_OBSERVER = ['disconnect', 'unobserve']
const LISTENER_METHODS = ['addEventListener', 'removeEventListener']
const TYPE_WRAPPERS = ['TSAsExpression', 'TSNonNullExpression', 'ChainExpression']
const DESTROY_HOOK = 'beforeDestroy'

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

/** `this.foo` in `removeEventListener('blur', this.foo)`. This does not call `foo()`. */
const isListenerHandler = (node) => {
    const { parent } = node
    if (TYPE_WRAPPERS.includes(parent.type)) return isListenerHandler(parent)

    return (
        parent.type === 'CallExpression' &&
        LISTENER_METHODS.includes(calleeName(parent)) &&
        parent.arguments[1] === node
    )
}

/** The property that stores a new timer or observer: `this.foo = setInterval()` or `foo = new ResizeObserver()`. */
const storedIn = (node) => {
    const { parent } = node
    if (TYPE_WRAPPERS.includes(parent.type)) return storedIn(parent)
    if (parent.type === 'AssignmentExpression') return thisProperty(parent.left)
    if (parent.type === 'PropertyDefinition') return parent.key.name ?? null

    return null
}

/** The third argument is a boolean or an object. It is null if the value is unknown, e.g. a variable. */
const getCapture = (options) => {
    if (!options) return false
    if (options.type === 'Literal') return options.value === true
    if (options.type !== 'ObjectExpression') return null

    // the last one wins, and `...options` or `[name]` (without a known name) can contain capture
    const last = options.properties.findLast((property) => ['capture', null].includes(optionName(property)))
    if (!last) return false

    return optionName(last) === null ? null : getCapture(last.value)
}

/** A listener on window or document. The event is null if it is a variable. */
const getListener = (sourceCode, { callee, arguments: [event, handler, options] }) => {
    // `addEventListener()` is the same as `window.addEventListener()`
    const target = callee.type === 'Identifier' ? 'window' : callee.object?.name
    if (!GLOBAL_TARGETS.includes(target)) return null

    const fn = unwrap(handler)
    return {
        target,
        event: event?.type === 'Literal' ? event.value : null,
        // an inline function or bind() creates a new function each time, so it can't be removed
        handler: ['Identifier', 'MemberExpression'].includes(fn?.type) ? sourceCode.getText(fn) : null,
        capture: getCapture(options),
    }
}

/** `{ signal }` removes the listener. The rule does not check that `abort()` is called. */
const hasSignal = ({ arguments: [, , options] }) =>
    options?.type === 'ObjectExpression' && findOption(options, 'signal') !== undefined

const isSameOrUnknown = (a, b) => a === null || b === null || a === b

const isRemovedBy = (listener, removed) =>
    listener.target === removed.target &&
    listener.handler !== null &&
    listener.handler === removed.handler &&
    isSameOrUnknown(listener.event, removed.event) &&
    isSameOrUnknown(listener.capture, removed.capture)

/** What a class member releases, and the members it uses. */
const createMember = () => ({ uses: new Set(), timers: new Set(), observers: new Set(), listeners: [] })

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
            listener:
                'This listener outlives the component. Remove it with `{{target}}.removeEventListener()` in `beforeDestroy()`. Use the same event, handler and `capture` option. An inline function can not be removed.',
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
                if (name && !isListenerHandler(node)) memberOf(node).uses.add(name)
            },
            CallExpression(node) {
                if (!component) return

                const name = calleeName(node)
                if (name === 'setInterval') component.intervals.push(node)
                if (CLEAR_TIMER.includes(name)) memberOf(node).timers.add(thisProperty(node.arguments[0]))
                if (RELEASE_OBSERVER.includes(name)) memberOf(node).observers.add(thisProperty(node.callee.object))

                const listener = getListener(context.sourceCode, node)
                if (!listener) return
                if (name === 'removeEventListener') memberOf(node).listeners.push(listener)
                if (name === 'addEventListener' && !hasSignal(node)) component.listeners.push({ node, listener })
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
                const removedListeners = released.flatMap(({ listeners }) => listeners)

                for (const node of component.intervals) {
                    if (!isReleased('timers', node)) report(node, 'clearInterval()')
                }
                for (const node of component.observers) {
                    if (!isReleased('observers', node)) report(node, 'disconnect()')
                }
                for (const { node, listener } of component.listeners) {
                    if (removedListeners.some((removed) => isRemovedBy(listener, removed))) continue
                    context.report({ node, messageId: 'listener', data: { target: listener.target } })
                }
                component = null
            },
        }
    },
}
