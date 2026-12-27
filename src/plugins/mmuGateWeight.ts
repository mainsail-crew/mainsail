export interface MmuGateWeight {
    remaining: number
    total: number
}

interface MmuGateWeightSpool {
    remaining_weight?: number | null
    initial_weight?: number | null
    filament?: { weight?: number | null } | null
}

export function mmuGateWeight(
    spool: MmuGateWeightSpool | null,
    remainingWeight: number | undefined,
    initialWeight: number | undefined
): MmuGateWeight | null {
    if (spool) {
        const remaining = spool.remaining_weight ?? null
        const total = spool.initial_weight ?? spool.filament?.weight ?? null

        return remaining === null || total === null ? null : { remaining, total }
    }

    const remaining = remainingWeight ?? -1
    const total = initialWeight ?? -1

    return remaining < 0 || total <= 0 ? null : { remaining, total }
}

export function mmuGateWeightPercent(weight: MmuGateWeight | null): number {
    if (!weight || weight.total <= 0) return -1

    return Math.ceil(Math.max(0, Math.min(100, (weight.remaining / weight.total) * 100)))
}

export function mmuGateWeightText(weight: MmuGateWeight | null): string | null {
    if (!weight) return null

    const { remaining, total } = weight
    if (total >= 1000) {
        let totalRound = Math.floor(total / 1000)
        if (totalRound !== total / 1000) {
            totalRound = Math.round(total / 100) / 10
        }

        return `${Math.round(remaining)}g / ${totalRound}kg`
    }

    return `${Math.round(remaining)} / ${Math.round(total)}g`
}
