import Component from 'vue-class-component'
import BaseMixin from './base'
import { Prop } from 'vue-property-decorator'
import throttle from 'lodash.throttle'

export type ResponsiveElement = {
    is: {
        [key: string]: boolean
    }
}

/** Conditions for the size of the element, keyed by the name of the breakpoint */
export type ResponsiveBreakpoints = Record<string, (el: DOMRect) => boolean>

@Component
export default class ResponsiveMixin extends BaseMixin {
    @Prop({ type: Object, required: true }) declare protected breakpoints: ResponsiveBreakpoints

    observer?: ResizeObserver

    el: ResponsiveElement = {
        is: {},
    }

    mounted() {
        if (this.breakpoints) {
            this.$nextTick(() => {
                this.observer = new ResizeObserver(throttle(this.onResize, 50))
                if (this.$el instanceof Element) {
                    this.observer.observe(this.$el)
                }
            })
        }
    }

    beforeDestroy() {
        if (this.$el instanceof Element) {
            this.observer?.unobserve(this.$el)
        }
    }

    private onResize(entries: ResizeObserverEntry[]) {
        if (entries[0].contentRect.height === 0 && entries[0].contentRect.width === 0) {
            return
        }

        const cr = entries[0].contentRect
        const conds = this.breakpoints
        for (const breakpoint in conds) {
            this.$set(this.el.is, breakpoint, conds[breakpoint](cr))
        }
    }
}
