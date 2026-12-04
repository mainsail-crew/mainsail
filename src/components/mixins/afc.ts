import Vue from 'vue'
import Component from 'vue-class-component'
import { SpoolmanSpool } from '@/types/spoolman'
import type {
    AfcBufferStatus,
    AfcExtruderSettings,
    AfcExtruderStatus,
    AfcHubStatus,
    AfcLaneSettings,
    AfcLaneStatus,
    AfcState,
    AfcStatus,
} from '@/types/klipper/afc'

@Component
export default class AfcMixin extends Vue {
    get afcExists(): boolean {
        return 'AFC' in this.$store.state.printer
    }

    get afc(): Partial<AfcStatus> {
        return this.$store.state.printer.AFC ?? {}
    }

    get afcExtruders(): string[] {
        return this.afc.extruders ?? []
    }

    get afcHubs(): string[] {
        return this.afc.hubs ?? []
    }

    get afcUnits(): string[] {
        return this.afc.units ?? []
    }

    get afcLanes(): string[] {
        return this.afc.lanes ?? []
    }

    get afcLoadedSpools(): { lane: string; spoolId: number }[] {
        if (this.afcLanes.length === 0) return []

        const spoolIds: { lane: string; spoolId: number }[] = []
        this.afcLanes.forEach((name) => {
            const lane = this.getAfcLaneObject(name)
            if (!lane.spool_id) return

            spoolIds.push({
                lane: name,
                spoolId: lane.spool_id,
            })
        })

        return spoolIds
    }

    get afcErrorState(): boolean {
        return this.afc.error_state ?? false
    }

    get afcCurrentLane(): Partial<AfcLaneStatus> | null {
        const current = this.afc.current_load ?? this.afc.current_lane ?? null
        if (current === null) return null

        return this.getAfcLaneObject(current)
    }

    get afcCurrentBuffer(): Partial<AfcBufferStatus> | null {
        const name = this.afcCurrentLane?.buffer ?? null
        if (name === null) return null

        return this.getAfcBufferObject(name)
    }

    get afcCurrentState(): AfcState | '' {
        return this.afc.current_state ?? ''
    }

    get afcMapList(): string[] {
        const lanes = this.afc.lanes ?? []
        const seen = new Set<string>()

        for (const laneName of lanes) {
            const lane = this.getAfcLaneObject(laneName)
            if (!lane?.map) continue

            const tools = Array.isArray(lane.map) ? lane.map : [lane.map]
            for (const tool of tools) {
                if (tool) seen.add(tool)
            }
        }

        return [...seen].sort((a, b) => a.localeCompare(b))
    }

    get afcExistsSpoolman(): boolean {
        return this.$store.state.server.components.includes('spoolman')
    }

    get afcShowFilamentName(): boolean {
        return this.$store.state.gui.view.afc?.showFilamentName ?? false
    }

    get afcShowLaneInfinite(): boolean {
        return this.$store.state.gui.view.afc?.showLaneInfinite ?? true
    }

    get afcShowUnitIcons(): boolean {
        return this.$store.state.gui.view.afc?.showUnitIcons ?? true
    }

    get afcHiddenExtruders(): string[] {
        return this.$store.state.gui.view.afc?.hiddenExtruders ?? []
    }

    get afcHiddenUnits(): string[] {
        return this.$store.state.gui.view.afc?.hiddenUnits ?? []
    }

    get afcCurrentToolchange(): number | undefined {
        return this.afc.current_toolchange ?? undefined
    }

    getPrinterObject<T>(key: string): Partial<T> | null {
        return (this.$store.state.printer[key] as Partial<T> | undefined) ?? null
    }

    getPrinterSettings<T>(key: string): Partial<T> | null {
        const settings = this.$store.state.printer.configfile?.settings ?? {}

        return (settings[key.toLowerCase()] as Partial<T> | undefined) ?? null
    }

    getAfcLaneObject(lane: string): Partial<AfcLaneStatus> {
        const key_stepper = `AFC_stepper ${lane}`
        const key_lane = `AFC_lane ${lane}`
        return this.getPrinterObject<AfcLaneStatus>(key_stepper) ?? this.getPrinterObject<AfcLaneStatus>(key_lane) ?? {}
    }

    getAfcLaneSettings(lane: string): Partial<AfcLaneSettings> {
        const key_stepper = `AFC_stepper ${lane}`
        const key_lane = `AFC_lane ${lane}`
        return (
            this.getPrinterSettings<AfcLaneSettings>(key_stepper) ??
            this.getPrinterSettings<AfcLaneSettings>(key_lane) ??
            {}
        )
    }

    getAfcLaneFilament(laneName: string): { color: string; name: string; type: string; weight: number } {
        const lane = this.getAfcLaneObject(laneName)
        const spoolId = lane.spool_id ?? 0
        const spool: SpoolmanSpool | null = this.$store.getters['server/spoolman/getSpool'](spoolId)

        return {
            color: lane.color ?? '#000000',
            name: spool?.filament?.name ?? '--',
            type: lane.material ?? '--',
            weight: lane.weight ?? 0,
        }
    }

    getAfcExtruderObject(extruder: string): Partial<AfcExtruderStatus> {
        return this.getPrinterObject<AfcExtruderStatus>(`AFC_extruder ${extruder}`) ?? {}
    }

    getAfcExtruderSettings(extruder: string): Partial<AfcExtruderSettings> {
        return this.getPrinterSettings<AfcExtruderSettings>(`AFC_extruder ${extruder}`) ?? {}
    }

    getAfcBufferObject(buffer: string): Partial<AfcBufferStatus> | null {
        return this.getPrinterObject<AfcBufferStatus>(`AFC_buffer ${buffer}`)
    }

    getAfcHubObject(hub: string): Partial<AfcHubStatus> {
        return this.getPrinterObject<AfcHubStatus>(`AFC_hub ${hub}`) ?? {}
    }
}
