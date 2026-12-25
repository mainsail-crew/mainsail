import Component from 'vue-class-component'
import { Mixins } from 'vue-property-decorator'
import BaseMixin from '@/components/mixins/base'
import { SpoolmanSpool } from '@/types/spoolman'
import { FileStateGcodefile } from '@/store/files/types'
import { convertStringToArray, getFileFilamentColors } from '@/plugins/helpers'
import { autoMap, AutoMapLane, AutoMapTool } from '@/plugins/afcAutoMap'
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

// AFC's default full-spool weight (g) when no initial_weight is tracked (e.g. no Spoolman spool)
const AFC_DEFAULT_SPOOL_WEIGHT = 1000

@Component
export default class AfcMixin extends Mixins(BaseMixin) {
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

    getAfcSpool(spoolId: number | undefined): SpoolmanSpool | null {
        if (!spoolId) return null

        return this.$store.getters['server/spoolman/getSpool'](spoolId)
    }

    // Link to the spool in Spoolman. spoolManagerUrl swaps a localhost/loopback host
    // for the printer's hostname so remote browsers can reach it
    getAfcSpoolUrl(spoolId: number | undefined): string | undefined {
        if (!this.spoolManagerUrl || !spoolId) return undefined

        return `${this.spoolManagerUrl.replace(/\/$/, '')}/spool/show/${spoolId}`
    }

    // Color decision order: td1_color (when enabled) -> spoolman color_hex -> lane color from AFC
    getAfcLaneColor(laneName: string, spool: SpoolmanSpool | null): string {
        const lane = this.getAfcLaneObject(laneName)
        const afcShowTd1Color: boolean = this.$store.state.gui.view.afc?.showTd1Color ?? false

        if (this.afc?.td1_present && lane?.td1_color && afcShowTd1Color) return `#${lane.td1_color}`
        if (spool?.filament?.color_hex) return `#${spool.filament.color_hex.replace(/^#/, '')}`

        return lane?.color || ''
    }

    getAfcLaneMaterial(laneName: string, spool: SpoolmanSpool | null): string {
        return spool?.filament?.material ?? this.getAfcLaneObject(laneName).material ?? ''
    }

    getAfcLaneFilamentName(laneName: string, spool: SpoolmanSpool | null): string {
        return spool?.filament?.name || this.getAfcLaneObject(laneName).filament_name || ''
    }

    getAfcLaneRemainingWeight(laneName: string, spool: SpoolmanSpool | null): number | undefined {
        return spool?.remaining_weight ?? this.getAfcLaneObject(laneName).weight ?? undefined
    }

    // Full weight prefers the spoolman value, then the AFC lane value, then AFC's default spool weight
    getAfcLaneFullWeight(laneName: string, spool: SpoolmanSpool | null): number {
        const lane = this.getAfcLaneObject(laneName)

        return spool?.initial_weight ?? lane?.initial_weight ?? AFC_DEFAULT_SPOOL_WEIGHT
    }

    getAfcSpoolPercent(remainingWeight: number | undefined, fullWeight: number): number {
        if (remainingWeight === undefined || fullWeight <= 0) return 100

        // Clamping to 100 just in case remainingWeight is greater than fullWeight
        // as this could exceed 100
        return Math.min(100, Math.round((remainingWeight / fullWeight) * 100))
    }

    // Prefer referenced_tools, because filament_weights can round small usages down to 0
    afcGetUsedTools(file: FileStateGcodefile): number[] {
        const referencedTools = file.referenced_tools ?? []
        if (referencedTools.length > 0) return [...referencedTools].sort((a, b) => a - b)

        return (file.filament_weights ?? []).flatMap((weight, tool) => (weight > 0 ? [tool] : []))
    }

    // Map used tools to loaded lanes with the lowest total cost (see plugins/afcAutoMap)
    afcAutoMap(file: FileStateGcodefile) {
        const fileColors = getFileFilamentColors(file)
        const fileTypes = convertStringToArray(file.filament_type ?? '')
        const usedTools = this.afcGetUsedTools(file)
        if (!usedTools.length) return

        const isMapped = (lane: string, tool: number) => {
            const map = this.getAfcLaneObject(lane).map
            const tools = Array.isArray(map) ? map : [map]
            return tools.some((t) => t?.toLowerCase() === `t${tool}`)
        }

        const tools: AutoMapTool[] = usedTools.map((tool) => ({
            tool,
            color: fileColors[tool],
            material: fileTypes[tool],
            weight: file.filament_weights?.[tool],
        }))

        const lanes: AutoMapLane[] = this.afcLanes
            .map((lane) => ({ lane, object: this.getAfcLaneObject(lane) }))
            .filter(({ object }) => object.load && object.prep)
            .map(({ lane, object }) => ({
                lane,
                color: object.color,
                material: object.material,
                weight: object.weight,
                current: usedTools.reduce<boolean[]>((acc, tool) => {
                    acc[tool] = isMapped(lane, tool)
                    return acc
                }, []),
            }))

        if (!lanes.length) {
            this.$toast.warning(this.$t('Dialogs.StartPrint.Afc.AutoMapNoLanes').toString())
            return
        }

        const mapping = autoMap(tools, lanes)
        const unmapped = tools.filter(({ tool }) => !mapping.has(tool)).map(({ tool }) => `T${tool}`)

        const gcode = [...mapping]
            .filter(([tool, lane]) => !isMapped(lane, tool))
            .map(([tool, lane]) => `SET_MAP LANE=${lane} MAP=T${tool}`)

        if (gcode.length) {
            this.$store.dispatch('printer/sendGcode', gcode.join('\n'))
        }

        if (unmapped.length) {
            this.$toast.warning(
                this.$t('Dialogs.StartPrint.Afc.AutoMapUnmapped', { tools: unmapped.join(', ') }).toString()
            )
        } else if (!gcode.length) {
            this.$toast.success(this.$t('Dialogs.StartPrint.Afc.AutoMapUnchanged').toString())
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

    // Builds "material | extruder temp | bed temp" display string, skipping missing temps
    buildAfcMaterialDetails(material: string, extruderTemp: number | undefined, bedTemp: number | undefined): string {
        const parts = [material || '--']
        if (extruderTemp !== undefined) parts.push(`${extruderTemp}°C`)
        if (bedTemp !== undefined) parts.push(`${bedTemp}°C`)

        return parts.join(' | ')
    }

    // Builds "#id | vendor" as tooltip headline, skipping a missing vendor
    buildAfcLaneTooltipHeadline(laneName: string, spool: SpoolmanSpool | null): string {
        const headline = `#${this.getAfcLaneObject(laneName).spool_id ?? 0}`
        const vendor = spool?.filament?.vendor?.name

        return vendor ? `${headline} | ${vendor}` : headline
    }

    // Tooltip text below the headline, returned as one string to avoid extra re-renders
    buildAfcLaneTooltipText(laneName: string, spool: SpoolmanSpool | null): string {
        const material = this.getAfcLaneMaterial(laneName, spool)
        const extruderTemp = spool?.filament?.settings_extruder_temp
        const bedTemp = spool?.filament?.settings_bed_temp
        const remainingWeight = this.getAfcLaneRemainingWeight(laneName, spool)

        return [
            this.getAfcLaneFilamentName(laneName, spool),
            material && this.buildAfcMaterialDetails(material, extruderTemp, bedTemp),
            this.buildAfcWeightsOutput(remainingWeight, spool?.used_weight),
        ]
            .filter((line) => !!line)
            .join('\n')
    }

    // Builds translated "remaining | used" weight display string, or undefined when remaining weight is unknown
    buildAfcWeightsOutput(remainingWeight: number | undefined, usedWeight: number | undefined): string | undefined {
        if (remainingWeight === undefined) return undefined

        const parts = [
            this.$t('Panels.AfcPanel.WeightRemaining', {
                weight: Math.round(remainingWeight),
            }).toString(),
        ]

        if (usedWeight !== undefined) {
            parts.push(
                this.$t('Panels.AfcPanel.WeightUsed', {
                    weight: Math.round(usedWeight),
                }).toString()
            )
        }

        return parts.join(' | ')
    }
}
