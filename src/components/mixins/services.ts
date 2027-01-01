import Vue from 'vue'
import Component from 'vue-class-component'

@Component
export default class ServiceMixins extends Vue {
    get hideOtherInstances() {
        return this.$store.state.gui.uiSettings.hideOtherInstances ?? false
    }

    get klipperInstance(): string {
        return this.$store.state.server.system_info?.instance_ids?.klipper ?? ''
    }

    get moonrakerInstance(): string {
        return this.$store.state.server.system_info?.instance_ids?.moonraker ?? ''
    }
}
