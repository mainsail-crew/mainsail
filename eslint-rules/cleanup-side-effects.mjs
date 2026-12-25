import { decoratorNames } from './utils.mjs'

const GLOBAL_TARGETS = ['window', 'document']
const OBSERVERS = ['ResizeObserver', 'MutationObserver', 'IntersectionObserver']
const ANY_EVENT = '*'

/** `foo()`, `window.foo()` -> 'foo' */
const calleeName = ({ callee }) => callee.name ?? callee.property?.name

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

        const onCall = (node) => {
            if (!component) return

            const name = calleeName(node)
            component.calls.add(name)
            if (name === 'setInterval') component.intervals.push(node)

            const key = listenerKey(node)
            if (!key) return
            if (name === 'removeEventListener') component.removed.add(key)
            if (name === 'addEventListener' && !removesItself(node)) component.listeners.push({ node, key })
        }

        const report = (node, cleanup) => context.report({ node, messageId: 'leak', data: { cleanup } })

        return {
            ClassDeclaration(node) {
                if (!decoratorNames(node).includes('Component')) return
                component = { calls: new Set(), intervals: [], observers: [], listeners: [], removed: new Set() }
            },
            CallExpression: onCall,
            NewExpression(node) {
                if (OBSERVERS.includes(node.callee.name)) component?.observers.push(node)
            },
            'ClassDeclaration:exit'() {
                if (!component) return
                const { calls, intervals, observers, listeners, removed } = component

                // both functions clear both timer types
                if (!calls.has('clearInterval') && !calls.has('clearTimeout'))
                    intervals.forEach((node) => report(node, 'clearInterval()'))
                if (!calls.has('disconnect') && !calls.has('unobserve'))
                    observers.forEach((node) => report(node, 'disconnect()'))
                for (const { node, key } of listeners) {
                    if (isListenerRemoved(key, removed)) continue
                    report(node, `${key.split(':')[0]}.removeEventListener()`)
                }
                component = null
            },
        }
    },
}
