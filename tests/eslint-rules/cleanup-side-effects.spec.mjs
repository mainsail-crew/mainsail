import { component, errors, run } from './helpers.mjs'

run('cleanup-side-effects', {
    valid: [
        component(`
            mounted() { window.addEventListener('blur', this.a); this.t = setInterval(this.a, 1); this.o = new ResizeObserver(this.a) }
            beforeDestroy() { window.removeEventListener('blur', this.a); clearTimeout(this.t); this.o?.disconnect() }
        `),
        // the event name is a variable
        component(`
            mounted() { EVENTS.forEach((event) => document.addEventListener(event, this.a)) }
            beforeDestroy() { EVENTS.forEach((event) => document.removeEventListener(event, this.a)) }
        `),
        // the listener removes itself
        component(`mounted() { document.addEventListener('mouseup', this.a, { once: true }) }`),
        component(`mounted() { document.addEventListener('mouseup', this.a, { signal: this.signal }) }`),
        // the element is destroyed together with the component
        component(`mounted() { this.$el.addEventListener('click', this.a) }`),
        `window.addEventListener('blur', fn)`,
    ],
    invalid: [
        { code: component(`mounted() { window.addEventListener('blur', this.a) }`), errors: errors('leak') },
        { code: component('mounted() { window.setInterval(this.a, 1) }'), errors: errors('leak') },
        { code: component('mounted() { new MutationObserver(this.a) }'), errors: errors('leak') },
        {
            // another event
            code: component(`
                mounted() { window.addEventListener('blur', this.a); window.addEventListener('focus', this.a) }
                beforeDestroy() { window.removeEventListener('blur', this.a) }
            `),
            errors: [{ messageId: 'leak', line: 4 }],
        },
        {
            // another target
            code: component(`
                mounted() { document.addEventListener('blur', this.a) }
                beforeDestroy() { window.removeEventListener('blur', this.a) }
            `),
            errors: errors('leak'),
        },
        {
            code: component(`mounted() { window.addEventListener('blur', this.a, { once: false }) }`),
            errors: errors('leak'),
        },
    ],
})
