import { formatPrintTime } from '@/plugins/helpers'

export type WebcamOverlayDisplayMode = 'auto' | 'hidden' | 'dummy'

export interface WebcamOverlayPrinterState {
    [key: string]:
        | {
              temperature?: number | null
              target?: number | null
              speed?: number | null
          }
        | unknown
    toolhead?: {
        extruder?: string
    }
    print_stats?: {
        print_duration?: number
    }
    fan?: {
        speed?: number
    }
}

export interface WebcamOverlayGetterValues {
    printPercent: number
    estimatedTimeEtaFormatted: string
    printCurrentLayer: number
    printMaxLayers: number
}

const TOKEN_PATTERN = /%([a-zA-Z0-9_]+)%/g

const DUMMY_TOKEN_VALUES: Record<string, string> = {
    temp_extruder: '210.0°C',
    temp_bed: '60.0°C',
    temp_mcu: '38.0°C',
    temp_pi: '32.0°C',
    percent_done: '85%',
    eta: '17:35',
    layer: '42 / 200',
    print_time: '01:23:45',
    fan: '75%',
}

export const DEFAULT_WEBCAM_OVERLAY_TEMPLATE =
    '%temp_extruder% - %temp_bed% || %percent_done% - %eta%'

export function resolveWebcamOverlayTemplate(
    template: string,
    printer: WebcamOverlayPrinterState,
    getters: WebcamOverlayGetterValues,
    displayMode: WebcamOverlayDisplayMode
): string {
    if (!template.trim()) return ''

    if (displayMode === 'dummy') {
        return template.replace(TOKEN_PATTERN, (_, rawToken: string) => {
            const key = rawToken.toLowerCase()
            return DUMMY_TOKEN_VALUES[key] ?? resolveOverlayToken(rawToken, printer, getters) ?? '—'
        })
    }

    return template.replace(TOKEN_PATTERN, (_, rawToken: string) => {
        return resolveOverlayToken(rawToken, printer, getters) ?? '—'
    })
}

function resolveOverlayToken(
    rawToken: string,
    printer: WebcamOverlayPrinterState,
    getters: WebcamOverlayGetterValues
): string | null {
    const token = rawToken.toLowerCase()

    if (token === 'temp_extruder' || token === 'extruder_temp') {
        const extruder = printer.toolhead?.extruder ?? 'extruder'
        return formatHeaterTemperature(printer[extruder])
    }

    if (token === 'temp_bed' || token === 'bed_temp') {
        return formatHeaterTemperature(printer.heater_bed)
    }

    if (token.startsWith('temp_')) {
        const suffix = token.slice(5)
        return resolveNamedTemperature(suffix, printer)
    }

    if (token === 'percent_done' || token === 'progress') {
        const percent = Math.round((getters.printPercent ?? 0) * 100)
        if (percent <= 0) return null
        return `${percent}%`
    }

    if (token === 'eta') {
        const eta = getters.estimatedTimeEtaFormatted
        if (!eta || eta === '--') return null
        return eta
    }

    if (token === 'layer') {
        const current = getters.printCurrentLayer ?? 0
        const max = getters.printMaxLayers ?? 0
        if (current <= 0 && max <= 0) return null
        if (max > 0) return `${current} / ${max}`
        return `${current}`
    }

    if (token === 'print_time') {
        const duration = printer.print_stats?.print_duration
        if (typeof duration !== 'number' || duration <= 0) return null
        return formatPrintTime(duration, false)
    }

    if (token === 'fan') {
        const fanSpeed = getPartFanSpeed(printer)
        if (fanSpeed === null) return null
        return `${Math.round(fanSpeed * 100)}%`
    }

    return null
}

function resolveNamedTemperature(suffix: string, printer: WebcamOverlayPrinterState): string | null {
    const candidates = [
        suffix,
        suffix.replace(/_/g, ' '),
        `temperature_sensor ${suffix}`,
        `temperature_sensor ${suffix.replace(/_/g, ' ')}`,
    ]

    for (const key of candidates) {
        const formatted = formatHeaterTemperature(printer[key])
        if (formatted) return formatted
    }

    return null
}

function getPartFanSpeed(printer: WebcamOverlayPrinterState): number | null {
    const speed = printer.fan?.speed
    if (typeof speed !== 'number') return null
    if (speed > 1) return speed / 255

    return speed
}

function formatHeaterTemperature(heater: unknown): string | null {
    if (typeof heater !== 'object' || heater === null) return null

    const record = heater as { temperature?: number | null; target?: number | null }
    const temperature = typeof record.temperature === 'number' ? record.temperature : null
    const target = typeof record.target === 'number' ? record.target : null

    if (temperature === null && target === null) return null

    if (temperature === null) return `${target!.toFixed(1)}°C`
    if (target === null || target <= 0) return `${temperature.toFixed(1)}°C`

    return `${temperature.toFixed(1)} / ${target.toFixed(1)}°C`
}