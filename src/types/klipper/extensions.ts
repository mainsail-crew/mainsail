/**
 * Types of third party Klipper extensions (except AFC and Happy Hare, which have their own files)
 *
 * The status of these extensions is based on the Fluidd types and was not checked against their source.
 */

/**
 * Status of the `beacon` object
 *
 * @see https://github.com/beacon3d/beacon_klipper
 */
export interface BeaconStatus {
    last_sample?: {
        time: number
        value: number
        temp: number
        dist?: number | null
    } | null
    last_received_sample?: {
        temp: number
        clock: number
        time: number
        data: number
        data_smooth: number
        freq: number
    } | null
    last_z_result?: number | null
    last_probe_position?: [number, number] | null
    last_probe_result?: number | null
    last_offset_result?: number | null
    last_poke_result?: number | null
    model?: string | null
}

export type BeaconSettings = Record<string, unknown>

export type BeaconModelSettings = Record<string, unknown>

/**
 * Settings of the `cartographer` and `scanner` sections
 *
 * @see https://github.com/Cartographer3D/cartographer-klipper
 */
export type CartographerScannerSettings = Record<string, unknown>
