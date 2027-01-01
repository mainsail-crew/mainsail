import Vue from 'vue'
import Component from 'vue-class-component'

@Component
export default class ZoffsetMixin extends Vue {
    get homing_origin(): number[] {
        return this.$store.state.printer.gcode_move?.homing_origin ?? []
    }

    get z_gcode_offset(): number {
        return Math.round((this.homing_origin[2] ?? 0) * 1000) / 1000
    }

    get commands() {
        return this.$store.state.printer.gcode?.commands ?? {}
    }

    get settings() {
        return this.$store.state.printer.configfile?.settings ?? {}
    }

    get kinematics() {
        return this.settings.printer?.kinematics ?? 'cartesian'
    }

    get stepper_name() {
        if (this.kinematics === 'delta') return 'stepper_a'
        if (this.kinematics === 'generic_cartesian') return 'carriage carriage_z'

        return 'stepper_z'
    }

    get endstop_pin(): string | null {
        const endstopPin = this.settings[this.stepper_name]?.endstop_pin

        return typeof endstopPin === 'string' ? endstopPin.trim() : null
    }

    /** The Z gcode offset, formatted with 3 decimals */
    get zOffset(): string {
        return (this.homing_origin[2] ?? 0).toFixed(3)
    }
    get isEndstopProbe() {
        // remove spaces and search for probe:z_virtual_endstop
        return (this.endstop_pin ?? '').replaceAll(' ', '').search('probe:z_virtual_endstop') !== -1
    }

    get existZOffsetApplyProbe() {
        return 'Z_OFFSET_APPLY_PROBE' in this.commands
    }

    get existZOffsetApplyEndstop() {
        return 'Z_OFFSET_APPLY_ENDSTOP' in this.commands
    }

    get showSaveButton() {
        // hide button when offset is 0
        if (this.z_gcode_offset === 0) return false

        // show button when z endstop is probe and probe gcode exists
        if (this.isEndstopProbe && this.existZOffsetApplyProbe) return true

        // show button when z endstop is endstop and endstop gcode exists
        return !this.isEndstopProbe && this.existZOffsetApplyEndstop
    }

    get autoSaveZOffsetOption() {
        if (this.isEndstopProbe && this.existZOffsetApplyProbe) return 'Z_OFFSET_APPLY_PROBE'

        return 'Z_OFFSET_APPLY_ENDSTOP'
    }
}
