export type MmuTipSensor = 'entry' | 'exit' | 'sharedExit' | 'encoder' | 'extruder' | 'toolhead'

export interface MmuTipPlaces extends Record<MmuTipSensor, number> {
    unknown: number
    afterGate: number
    endBowden: number
    extruderEntrance: number
    beforeToolhead: number
    cutPoint: number
    gateBlade: number
    coolingTube: number
    nozzle: number
    clearance: number
}

export interface MmuTipStatus {
    filamentPos: number
    bypass: boolean
    gateEmpty: boolean
    bowdenProgress: number
    extruderProgress?: number
    encoderTravel?: number
    direction?: number
    idle?: boolean
    parkedPastEndstop?: boolean
    noBowden: boolean
    cutFragment?: boolean
    gateCut?: boolean
    gateHomingEndstop?: MmuTipSensor
    sensors: Partial<Record<MmuTipSensor, boolean | null>>
}

const POS_UNLOADED = 0
const POS_HOMED_GATE = 1
const POS_START_BOWDEN = 2
const POS_IN_BOWDEN = 3
const POS_END_BOWDEN = 4
const POS_HOMED_ENTRY = 5
const POS_HOMED_EXTRUDER = 6
const POS_EXTRUDER_ENTRY = 7
const POS_HOMED_TS = 8
const POS_IN_EXTRUDER = 9
const POS_LOADED = 10
const DIRECTION_LOAD = 1
const DIRECTION_UNLOAD = -1

// the encoder reports movement, not presence, so it never bounds the tip
const PRESENCE_SENSORS: MmuTipSensor[] = ['entry', 'exit', 'sharedExit', 'extruder', 'toolhead']
const GATE_SENSORS: MmuTipSensor[] = ['entry', 'exit', 'sharedExit']

const SENSOR_NAMES: Record<string, MmuTipSensor> = {
    mmu_entry: 'entry',
    mmu_exit: 'exit',
    mmu_shared_exit: 'sharedExit',
    encoder: 'encoder',
    extruder: 'extruder',
    toolhead: 'toolhead',
}

const STATE_PLACES: Record<number, keyof MmuTipPlaces> = {
    [POS_HOMED_ENTRY]: 'extruder',
    [POS_HOMED_EXTRUDER]: 'extruderEntrance',
    [POS_EXTRUDER_ENTRY]: 'beforeToolhead',
    [POS_HOMED_TS]: 'toolhead',
    [POS_IN_EXTRUDER]: 'coolingTube',
    [POS_LOADED]: 'nozzle',
}

export function mmuTipSensor(name: string): MmuTipSensor | undefined {
    return SENSOR_NAMES[name.replace(/^.*:/, '').replace(/_\d+$/, '')]
}

export function mmuHomingSensors(homing: { endstops?: string[] } | null | undefined): MmuTipSensor[] {
    const sensors = (homing?.endstops ?? []).map((name) => mmuTipSensor(name))

    return sensors.filter((sensor): sensor is MmuTipSensor => sensor !== undefined)
}

function gateHomingEndstop(status: MmuTipStatus) {
    const endstop = status.noBowden && status.gateHomingEndstop === 'sharedExit' ? 'extruder' : status.gateHomingEndstop
    if (endstop === undefined || endstop === 'encoder') return endstop

    return status.sensors[endstop] === undefined ? undefined : endstop
}

function parkedTip(status: MmuTipStatus, places: MmuTipPlaces, endstop?: MmuTipSensor) {
    if (!endstop) return places.afterGate - places.clearance

    return places[endstop] + (status.parkedPastEndstop ? places.clearance : -places.clearance)
}

// the bowden is measured from where the gate homing leaves the filament
function bowdenStart(status: MmuTipStatus, places: MmuTipPlaces) {
    const endstop = gateHomingEndstop(status)
    if (!endstop) return places.afterGate

    return places[endstop] + (status.parkedPastEndstop ? places.clearance : 0)
}

function bowdenTip(status: MmuTipStatus, places: MmuTipPlaces) {
    const start = bowdenStart(status, places)

    if (status.bowdenProgress >= 0) {
        const progress = Math.min(status.bowdenProgress, 100) / 100

        return start + (places.endBowden - start) * progress
    }

    if (status.filamentPos === POS_START_BOWDEN) return start
    if (status.filamentPos === POS_END_BOWDEN) return places.endBowden

    // the progress is withdrawn once the bowden move ends, so the tip is where that move was heading
    if (!status.idle && status.direction === DIRECTION_LOAD) return places.endBowden
    if (!status.idle && status.direction === DIRECTION_UNLOAD) return start

    return (start + places.endBowden) / 2
}

// the tip follows an encoder that homes the gate until the bowden move is reported
function encoderTip(status: MmuTipStatus, places: MmuTipPlaces) {
    const travel = status.encoderTravel
    if (travel === undefined || status.direction !== DIRECTION_LOAD) return undefined
    if (status.filamentPos > POS_HOMED_GATE) return undefined

    const start = bowdenStart(status, places)

    return start + (places.endBowden - start) * Math.min(travel, 1)
}

// 0 is the extruder gears and 100 the nozzle, negative when not reported
function extruderTip(status: MmuTipStatus, places: MmuTipPlaces) {
    const progress = status.extruderProgress ?? -1
    // without a homing sensor the state stays at the end of the bowden while the extruder loads
    if (progress < 0 || status.filamentPos < POS_END_BOWDEN) return undefined
    if (progress === 0 && status.direction === DIRECTION_UNLOAD && status.sensors.extruder !== undefined) {
        return places.extruder
    }

    return places.extruderEntrance + ((places.nozzle - places.extruderEntrance) * Math.min(progress, 100)) / 100
}

function boundsTip(status: MmuTipStatus, sensor: MmuTipSensor) {
    if (status.bypass) return !GATE_SENSORS.includes(sensor)

    return !(status.noBowden && sensor === 'sharedExit')
}

// a sensor past the cut sees the fragment, not the filament
function seesFragment(status: MmuTipStatus, places: MmuTipPlaces, sensor: MmuTipSensor) {
    return !!status.cutFragment && places[sensor] > places.cutPoint
}

function clearBoundsTip(status: MmuTipStatus, sensor: MmuTipSensor) {
    if (sensor === 'entry') return status.filamentPos <= POS_UNLOADED
    if (GATE_SENSORS.includes(sensor)) return status.filamentPos <= POS_HOMED_GATE

    return true
}

function stateTip(status: MmuTipStatus, places: MmuTipPlaces) {
    const pos = status.filamentPos
    const endstop = gateHomingEndstop(status)
    // a cut leaves the filament end at the blade, on top of the fragment
    const statePlace = status.cutFragment && pos === POS_IN_EXTRUDER ? 'cutPoint' : STATE_PLACES[pos]
    const progressTip = extruderTip(status, places)

    if (status.bypass) {
        if (pos < POS_HOMED_ENTRY) return 0
        if (progressTip !== undefined) return progressTip

        return statePlace ? places[statePlace] : places.unknown
    }

    if (pos < POS_UNLOADED) return places.unknown

    const travelTip = encoderTip(status, places)
    if (travelTip !== undefined) return travelTip

    if (pos === POS_UNLOADED) {
        if (status.gateEmpty) return 0

        return parkedTip(status, places, endstop)
    }

    if (pos === POS_HOMED_GATE) return endstop ? places[endstop] : places.afterGate

    if (progressTip !== undefined) return progressTip
    if ([POS_START_BOWDEN, POS_IN_BOWDEN, POS_END_BOWDEN].includes(pos)) return bowdenTip(status, places)

    return statePlace ? places[statePlace] : places.unknown
}

// a held tip stands in for the reported position, the sensors still bound it
export function mmuFilamentTip(status: MmuTipStatus, places: MmuTipPlaces, heldTip?: number) {
    if (status.gateCut) return places.gateBlade

    const sensors = PRESENCE_SENSORS.filter(
        (sensor) => boundsTip(status, sensor) && !seesFragment(status, places, sensor)
    )

    let lower = 0
    for (const sensor of sensors) {
        if (status.sensors[sensor] === true) lower = Math.max(lower, places[sensor])
    }

    // an unload leaves the tip at the sensor it has just cleared
    const clearance = status.direction === DIRECTION_UNLOAD ? 0 : places.clearance
    let upper = status.cutFragment ? places.cutPoint : Infinity
    for (const sensor of sensors) {
        const clear = status.sensors[sensor] === false && clearBoundsTip(status, sensor)
        if (clear && places[sensor] > lower) upper = Math.min(upper, places[sensor] - clearance)
    }

    // a reported extruder progress is followed through a homing move
    const held = extruderTip(status, places) === undefined ? heldTip : undefined

    return Math.max(lower, Math.min(held ?? stateTip(status, places), upper))
}
