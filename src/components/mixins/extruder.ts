import Vue from 'vue'
import { Component } from 'vue-property-decorator'
import { parseNumber } from '@/plugins/helpers'
import { PrinterStateExtruder } from '@/store/printer/types'
import type { ExtruderKey } from '@/types/klipper/status'
import type { ExtruderSettings } from '@/types/klipper/settings'

@Component
export default class ExtruderMixin extends Vue {
    get extruders(): PrinterStateExtruder[] {
        return this.$store.getters['printer/extruders']
    }

    get activeExtruder(): '' | ExtruderKey {
        return this.$store.state.printer.toolhead?.extruder ?? ''
    }

    get activeExtruderSettings(): ExtruderSettings | undefined {
        if (this.activeExtruder === '') return undefined

        return this.$store.state.printer.configfile?.settings?.[this.activeExtruder]
    }

    get filamentDiameter(): number {
        return parseNumber(this.activeExtruderSettings?.filament_diameter, 1.75)
    }

    get nozzleDiameter(): number {
        return parseNumber(this.activeExtruderSettings?.nozzle_diameter, 0.4)
    }

    get feedamount(): number {
        return Number(this.$store.state.gui.control.extruder.feedamount)
    }

    get feedrate(): number {
        return Number(this.$store.state.gui.control.extruder.feedrate)
    }

    get extrudeFactor() {
        return this.$store.state.printer?.gcode_move?.extrude_factor ?? 1
    }

    get extrudePossible(): boolean {
        return this.$store.getters['printer/isExtrudePossible']
    }

    get minExtrudeTemp(): number {
        return parseNumber(this.activeExtruderSettings?.min_extrude_temp, 170)
    }
}
