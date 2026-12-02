import Vue from 'vue'
import Component from 'vue-class-component'

@Component
export default class ControlMixin extends Vue {
    get absolute_coordinates() {
        return this.$store.state.printer?.gcode_move?.absolute_coordinates ?? true
    }

    get enableXYHoming(): boolean {
        return this.$store.state.gui.control.enableXYHoming
    }

    get feedrateXY() {
        return this.$store.state.gui.control?.feedrateXY ?? 100
    }

    get feedrateZ() {
        return this.$store.state.gui.control?.feedrateZ ?? 10
    }

    get existsQGL() {
        return this.$store.getters['printer/hasQuadGantryLevel']
    }

    get existsZtilt() {
        return this.$store.getters['printer/hasZTilt']
    }

    get existsBedTilt() {
        return this.$store.getters['printer/hasBedTilt']
    }

    get existsBedScrews() {
        return this.$store.getters['printer/hasBedScrews']
    }

    get existsDeltaCalibrate() {
        return this.$store.getters['printer/hasDeltaCalibrate']
    }

    get existsScrewsTilt() {
        return this.$store.getters['printer/hasScrewsTiltAdjust']
    }

    get existsFirmwareRetraction(): boolean {
        return this.$store.getters['printer/hasFirmwareRetraction']
    }

    get colorQuadGantryLevel() {
        const status = this.$store.state.printer.quad_gantry_level?.applied ?? true

        return status ? 'primary' : 'warning'
    }

    get colorZTilt() {
        let status = true

        // normal Klipper z_tilt
        if ('z_tilt' in this.$store.state.printer) {
            status = this.$store.state.printer.z_tilt?.applied ?? false
        }
        // check Kalico next gen z_tilt
        else if ('z_tilt_ng' in this.$store.state.printer) {
            status = this.$store.state.printer.z_tilt_ng?.applied ?? false
        }

        return status ? 'primary' : 'warning'
    }

    get defaultActionButton() {
        if (this.$store.getters['printer/hasQuadGantryLevel']) return 'qgl'
        else if (this.$store.getters['printer/hasZTilt']) return 'ztilt'

        return 'm84'
    }

    get actionButton(): string {
        const button = this.$store.state.gui.control.actionButton ?? this.defaultActionButton

        if (
            (button === 'qgl' && !this.$store.getters['printer/hasQuadGantryLevel']) ||
            (button === 'ztilt' && !this.$store.getters['printer/hasZTilt'])
        ) {
            return this.defaultActionButton
        }

        return button
    }

    /**
     * Axes home states
     */

    get homedAxes(): string {
        return this.$store.state.printer?.toolhead?.homed_axes ?? ''
    }

    get xAxisHomed(): boolean {
        return this.homedAxes.includes('x')
    }

    get yAxisHomed(): boolean {
        return this.homedAxes.includes('y')
    }

    get zAxisHomed(): boolean {
        return this.homedAxes.includes('z')
    }

    get macros() {
        return this.$store.getters['printer/macros']
    }

    get toolchangeMacros(): string[] {
        const sortToolchangeMacros = (a: string, b: string) => {
            const numberA = parseInt(a.slice(1))
            const numberB = parseInt(b.slice(1))

            return numberA - numberB
        }

        const commands = this.$store.state.printer.gcode?.commands ?? null
        if (commands) {
            return Object.keys(commands)
                .filter((gcode) => gcode.match(/^T\d+/))
                .sort(sortToolchangeMacros)
        }

        return Object.keys(this.$store.state.printer)
            .filter((gcode) => gcode.toLowerCase().match(/^gcode_macro t\d+/))
            .map((gcode) => gcode.slice(gcode.indexOf(' ') + 1))
            .sort(sortToolchangeMacros)
    }

    get existsClientLinearMoveMacro() {
        const macros = this.$store.state.printer?.gcode?.commands ?? {}

        return '_CLIENT_LINEAR_MOVE' in macros
    }

    doHome() {
        this.sendWithSharedLoading('G28', 'homeAll')
    }

    doHomeX() {
        this.sendWithSharedLoading('G28 X', 'homeX')
    }

    doHomeY() {
        this.sendWithSharedLoading('G28 Y', 'homeY')
    }

    doHomeXY() {
        this.sendWithSharedLoading('G28 X Y', 'homeXY')
    }

    doHomeZ() {
        this.sendWithSharedLoading('G28 Z', 'homeZ')
    }

    doQGL() {
        this.sendWithSharedLoading('QUAD_GANTRY_LEVEL', 'qgl')
    }

    doZtilt() {
        this.sendWithSharedLoading('Z_TILT_ADJUST', 'zTilt')
    }

    /**
     * The homing and leveling buttons exist in several components (toolhead panel, its menu, heightmap panel),
     * so their loading state is stored globally instead of in the component, which sends the G-Code.
     */
    async sendWithSharedLoading(gcode: string, loading: string) {
        await this.$store.dispatch('socket/addLoading', { name: loading })
        await this.$store.dispatch('printer/sendGcode', gcode)
        await this.$store.dispatch('socket/removeLoading', { name: loading })
    }

    doSendMove(gcode: string, feedrate: number) {
        let command =
            `SAVE_GCODE_STATE NAME=_ui_movement\n` +
            `G91\n` +
            `G1 ${gcode} F${feedrate * 60}\n` +
            `RESTORE_GCODE_STATE NAME=_ui_movement`

        if (this.existsClientLinearMoveMacro) {
            gcode = gcode
                .split(' ')
                .map((part) => {
                    const axis = part.slice(0, 1)
                    const value = parseFloat(part.slice(1))

                    return `${axis}=${value}`
                })
                .join(' ')

            command = `_CLIENT_LINEAR_MOVE ${gcode} F=${feedrate * 60}`
        }

        this.doSend(command)
    }

    doSend(gcode: string) {
        this.$store.dispatch('printer/sendGcode', gcode)
    }
}
