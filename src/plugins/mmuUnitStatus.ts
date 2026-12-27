import type { MmuFansStatus } from '@/types/klipper/happyHare'

type MmuFanMode = 'off' | 'on' | 'auto'

export interface MmuUnitFan {
    gate: number | null
    mode: MmuFanMode
    running: boolean
}

interface MmuUnitFanNames {
    name: string
    fan?: string
    fans?: string[]
}

const FAN_MODES: MmuFanMode[] = ['off', 'on', 'auto']

export function mmuUnitFans(
    fans: MmuFansStatus[] | undefined,
    unit: MmuUnitFanNames | undefined,
    speedOf: (name: string) => number | undefined
): MmuUnitFan[] {
    const status = fans?.find((entry) => entry.unit === unit?.name)
    if (!status || !unit) return []

    const names = unit.fans ?? [unit.fan ?? '']

    return status.modes.flatMap((mode, index) => {
        if (mode === null || !FAN_MODES[mode]) return []

        return {
            gate: status.per_gate ? status.first_gate + index : null,
            mode: FAN_MODES[mode],
            running: (speedOf(names[index] ?? '') ?? 0) > 0,
        }
    })
}

/** A drying time in minutes as "4h", "1h 30m" or "45m". */
export function mmuDurationText(minutes: number | null | undefined): string {
    if (typeof minutes !== 'number' || minutes <= 0) return ''

    const total = Math.round(minutes)
    const hours = Math.floor(total / 60)
    const rest = total % 60
    if (!hours) return `${rest}m`

    return rest ? `${hours}h ${rest}m` : `${hours}h`
}
