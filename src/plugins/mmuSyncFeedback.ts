export interface MmuBufferStatus {
    modelled?: number | null
    tension?: boolean | null
    compression?: boolean | null
    range?: number
    maxRange?: number
    springState?: string
}

export function mmuHasBuffer(
    state: string | null | undefined,
    unitConfig: Record<string, unknown> | undefined,
    hasSensors: boolean
) {
    if (state === null || state === 'unavailable') return false
    if (unitConfig) return mmuBufferName(unitConfig) !== undefined

    return hasSensors
}

export function mmuBufferName(unitConfig: Record<string, unknown> | undefined) {
    const buffer = unitConfig?.buffer

    return typeof buffer === 'string' && buffer !== '' ? buffer : undefined
}

export function mmuBufferArrows(tension: boolean | null | undefined, compression: boolean | null | undefined) {
    if (tension && compression) return 'neutral'
    if (tension) return 'tension'
    if (compression) return 'compression'

    return ''
}

export function mmuBufferLabel(
    state: string | null | undefined,
    tension: boolean | null | undefined,
    compression: boolean | null | undefined
) {
    if (state === 'tension') return 'tension'
    if (state === 'compressed') return 'compression'
    if (state === 'neutral') return tension && compression ? 'neutral' : ''
    if (state === 'inactive' || state === 'disabled') return state

    return ''
}

export function mmuBufferPiston(buffer: MmuBufferStatus) {
    const maximum = Math.max(0, buffer.maxRange ?? buffer.range ?? 1) || 1
    const range = Math.min(maximum, Math.max(0, buffer.range ?? maximum))
    const center = maximum / 2

    let position = Math.max(0, Math.min(maximum, center + ((buffer.modelled ?? 0) * range) / 2))
    // a switch sits at the end of the range, a buffer sprung that way rests at the end of its travel
    const tensionEnd = buffer.springState === 'tension' ? 0 : center - range / 2
    const compressionEnd = buffer.springState === 'compression' ? maximum : center + range / 2
    if (buffer.tension && !buffer.compression) position = Math.min(position, tensionEnd)
    if (buffer.compression && !buffer.tension) position = Math.max(position, compressionEnd)

    return position / maximum
}
