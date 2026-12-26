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
        // the cleanup is in a method that beforeDestroy() uses through another method
        component(`
            mounted() { window.addEventListener('blur', this.a); this.t = setInterval(this.a, 1) }
            beforeDestroy() { this.stop() }
            stop() { this.clear() }
            clear() { window.removeEventListener('blur', this.a); if (this.t) window.clearTimeout(this.t) }
        `),
        // type assertions and class fields
        component(`
            o = new window.ResizeObserver(this.a)
            mounted() { this.t = setInterval(this.a, 1) as unknown as number }
            beforeDestroy() { this.o!.disconnect(); clearInterval(this.t as number) }
        `),
        // methods that use each other
        component(`
            mounted() { this.t = setInterval(this.a, 1) }
            beforeDestroy() { this.a() }
            a() { this.b() }
            b() { this.a(); clearInterval(this.t) }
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
            // beforeDestroy() does not use the method with the cleanup
            code: component(`
                show() { window.addEventListener('blur', this.a) }
                hide() { window.removeEventListener('blur', this.a) }
                beforeDestroy() { this.other() }
            `),
            errors: errors('leak'),
        },
        {
            // another timer
            code: component(`
                mounted() { this.t = setInterval(this.a, 1); this.u = setInterval(this.a, 1) }
                beforeDestroy() { clearInterval(this.u); clearTimeout(this.debounce) }
            `),
            errors: errors('leak'),
        },
        {
            // disconnect() of another object
            code: component(`
                mounted() { this.o = new ResizeObserver(this.a) }
                beforeDestroy() { this.socket.disconnect() }
            `),
            errors: errors('leak'),
        },
        {
            // the timer is not stored, so beforeDestroy() can't clear it
            code: component(`
                mounted() { setInterval(this.a, 1) }
                beforeDestroy() { clearInterval(this.t) }
            `),
            errors: errors('leak'),
        },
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
