import { component, errors, run } from './helpers.mjs'

run('cleanup-side-effects', {
    valid: [
        component(`
            mounted() { window.addEventListener('blur', this.a); this.t = setInterval(this.a, 1); this.o = new ResizeObserver(this.a) }
            beforeDestroy() { window.removeEventListener('blur', this.a); clearTimeout(this.t); this.o?.disconnect() }
        `),
        // a call without `window`
        component(`
            mounted() { addEventListener('blur', this.a); window.addEventListener('focus', this.a) }
            beforeDestroy() { window.removeEventListener('blur', this.a); removeEventListener('focus', this.a) }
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
        // type assertions on the handler
        component(`
            mounted() { window.addEventListener('x', this.a as EventListener); window.addEventListener('y', this.b!) }
            beforeDestroy() { window.removeEventListener('x', this.a as EventListener); window.removeEventListener('y', this.b) }
        `),
        // the cleanup is in a callback
        component(`
            mounted() { EVENTS.forEach((event) => window.addEventListener(event, this.a)) }
            beforeDestroy() { EVENTS.forEach(this.remove) }
            remove(event) { window.removeEventListener(event, this.a) }
        `),
        // methods that use each other
        component(`
            mounted() { this.t = setInterval(this.a, 1) }
            beforeDestroy() { this.a() }
            a() { this.b() }
            b() { this.a(); clearInterval(this.t) }
        `),
        // the same capture option
        component(`
            mounted() { window.addEventListener('blur', this.a, true); window.addEventListener('focus', this.a, { passive: true }) }
            beforeDestroy() { window.removeEventListener('blur', this.a, { capture: true }); window.removeEventListener('focus', this.a) }
        `),
        // the value of capture is unknown
        component(`
            mounted() { window.addEventListener('blur', this.a, { capture: CAPTURE }); window.addEventListener('focus', this.a, { ...OPTIONS }) }
            beforeDestroy() { window.removeEventListener('blur', this.a, true); window.removeEventListener('focus', this.a, true) }
        `),
        // a later spread or computed name can override capture
        component(`
            mounted() { window.addEventListener('blur', this.a, { capture: true, ...OPTIONS }); window.addEventListener('focus', this.a, { 'capture': true, [NAME]: false }) }
            beforeDestroy() { window.removeEventListener('blur', this.a); window.removeEventListener('focus', this.a) }
        `),
        // the options are a variable
        component(`
            mounted() { window.addEventListener('blur', this.a, OPTIONS) }
            beforeDestroy() { window.removeEventListener('blur', this.a, OPTIONS) }
        `),
        // the signal removes the listener
        component(`mounted() { document.addEventListener('mouseup', this.a, { signal: this.signal }) }`),
        // the element is destroyed together with the component
        component(`mounted() { this.$el.addEventListener('click', this.a) }`),
        `window.addEventListener('blur', fn)`,
    ],
    invalid: [
        { code: component(`mounted() { window.addEventListener('blur', this.a) }`), errors: errors('listener') },
        { code: component(`mounted() { addEventListener('blur', this.a) }`), errors: errors('listener') },
        { code: component('mounted() { window.setInterval(this.a, 1) }'), errors: errors('leak') },
        { code: component('mounted() { new MutationObserver(this.a) }'), errors: errors('leak') },
        {
            // beforeDestroy() does not use the method with the cleanup
            code: component(`
                show() { window.addEventListener('blur', this.a) }
                hide() { window.removeEventListener('blur', this.a) }
                beforeDestroy() { this.other() }
            `),
            errors: errors('listener'),
        },
        ...['this.stop', 'this.stop as EventListener'].map((handler) => ({
            // beforeDestroy() removes the method with the cleanup as a listener, but does not call it
            code: component(`
                mounted() { this.t = setInterval(this.a, 1); window.addEventListener('blur', ${handler}) }
                beforeDestroy() { window.removeEventListener('blur', ${handler}) }
                stop() { clearInterval(this.t) }
            `),
            errors: errors('leak'),
        })),
        {
            // unobserve() only releases one element
            code: component(`
                mounted() { this.o = new ResizeObserver(this.a) }
                beforeDestroy() { this.o.unobserve(this.$el) }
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
            // another handler
            code: component(`
                mounted() { window.addEventListener('blur', this.a) }
                beforeDestroy() { window.removeEventListener('blur', this.b) }
            `),
            errors: errors('listener'),
        },
        {
            // another capture option
            code: component(`
                mounted() { window.addEventListener('blur', this.a, true) }
                beforeDestroy() { window.removeEventListener('blur', this.a) }
            `),
            errors: errors('listener'),
        },
        {
            // a quoted option
            code: component(`
                mounted() { window.addEventListener('blur', this.a, { 'capture': true }) }
                beforeDestroy() { window.removeEventListener('blur', this.a) }
            `),
            errors: errors('listener'),
        },
        {
            // capture overrides the spread
            code: component(`
                mounted() { window.addEventListener('blur', this.a, { ...OPTIONS, capture: true }) }
                beforeDestroy() { window.removeEventListener('blur', this.a) }
            `),
            errors: errors('listener'),
        },
        {
            // two different functions
            code: component(`
                mounted() { window.addEventListener('blur', () => this.a()) }
                beforeDestroy() { window.removeEventListener('blur', () => this.a()) }
            `),
            errors: errors('listener'),
        },
        {
            // a type assertion on an inline function
            code: component(`
                mounted() { window.addEventListener('x', (() => this.a()) as EventListener) }
                beforeDestroy() { window.removeEventListener('x', (() => this.a()) as EventListener) }
            `),
            errors: errors('listener'),
        },
        {
            // the event may never fire
            code: component(`mounted() { window.addEventListener('blur', this.a, { once: true }) }`),
            errors: errors('listener'),
        },
        {
            // another event
            code: component(`
                mounted() { window.addEventListener('blur', this.a); window.addEventListener('focus', this.a) }
                beforeDestroy() { window.removeEventListener('blur', this.a) }
            `),
            errors: [{ messageId: 'listener', line: 4 }],
        },
        {
            // another target
            code: component(`
                mounted() { document.addEventListener('blur', this.a) }
                beforeDestroy() { window.removeEventListener('blur', this.a) }
            `),
            errors: errors('listener'),
        },
        {
            code: component(`mounted() { window.addEventListener('blur', this.a, { once: false }) }`),
            errors: errors('listener'),
        },
    ],
})
