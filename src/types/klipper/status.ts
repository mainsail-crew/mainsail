/**
 * Klipper printer object status types
 *
 * These types describe the status of the Klipper printer objects, as returned by
 * `printer.objects.query`, `printer.objects.subscribe` and `notify_status_update`.
 * They were checked against the `get_status()` methods of the Klipper source (klippy/).
 * Fields that only exist in Kalico (a Klipper fork) are optional and marked as such.
 *
 * @see https://www.klipper3d.org/Status_Reference.html
 */

import type { KlippyState } from '@/types/moonraker/PrinterRPC'
import type { KlipperConfigSettings } from './settings'

type NonZeroDigit = '1' | '2' | '3' | '4' | '5' | '6' | '7' | '8' | '9'
type Digit = '0' | NonZeroDigit

/** Name of an extruder object: `extruder`, `extruder1` ... `extruder99` */
export type ExtruderKey = 'extruder' | `extruder${NonZeroDigit}` | `extruder${NonZeroDigit}${Digit}`

/** Name of a TMC stepper driver object, e.g. `tmc2209 stepper_x` */
export type TmcKey = `tmc${'2130' | '2208' | '2209' | '2240' | '2660' | '5160' | '5262'} ${string}`

/**
 * Coordinate in the order x, y, z, e, followed by the positions of extra axes (e.g. manual steppers).
 * Klipper always reports at least 4 values.
 *
 * @see https://www.klipper3d.org/Status_Reference.html#accessing-coordinates
 */
export type KlipperCoordinate = [number, number, number, number, ...number[]]

export interface ConfigFileStatus {
    /** The raw config file options (as strings), keyed by the section and option name */
    config: Record<string, Record<string, string>>
    /** The parsed config file options (including defaults), keyed by the lowercase section and option name */
    settings: KlipperConfigSettings
    /** Deprecated or invalid options and runtime warnings */
    warnings: ConfigFileWarning[]
    /** True if SAVE_CONFIG has pending changes */
    save_config_pending: boolean
    /** Pending SAVE_CONFIG changes, keyed by section. `null` means the section will be removed. */
    save_config_pending_items: Record<string, Record<string, string> | null>
}

export type ConfigFileWarning =
    | {
          type: 'deprecated_option'
          message: string
          section: string
          option: string
      }
    | {
          type: 'deprecated_value'
          message: string
          section: string
          option: string
          value: string
      }
    | {
          type: 'runtime_warning'
          message: string
      }

export interface GcodeMoveStatus {
    speed_factor: number
    /** Current speed in mm/min */
    speed: number
    extrude_factor: number
    absolute_coordinates: boolean
    absolute_extrude: boolean
    homing_origin: KlipperCoordinate
    position: KlipperCoordinate
    gcode_position: KlipperCoordinate
    /** Index of each axis in the coordinates, e.g. `{ x: 0, y: 1, z: 2, e: 3 }` */
    axis_map: Record<string, number>
}

export interface IdleTimeoutStatus {
    state: 'Idle' | 'Printing' | 'Ready'
    /** Duration of the current print in seconds, 0 while not printing */
    printing_time: number
    /** Configured idle timeout in seconds */
    idle_timeout: number
}

export interface SystemStatsStatus {
    sysload: number
    cputime: number
    memavail: number
}

export interface ToolheadStatus {
    homed_axes: string
    axis_minimum: KlipperCoordinate
    axis_maximum: KlipperCoordinate
    /** Lowest Z height of the cone shaped print area, only for delta printers */
    cone_start_z?: number
    print_time: number
    stalls: number
    estimated_print_time: number
    /** Name of the active extruder, an empty string if there is none */
    extruder: '' | ExtruderKey
    position: KlipperCoordinate
    max_velocity: number
    max_accel: number
    minimum_cruise_ratio: number
    /** @deprecated Only in older Klipper versions, replaced by minimum_cruise_ratio */
    max_accel_to_decel?: number
    square_corner_velocity: number
    /** Index of extra axes (the extruder and e.g. manual steppers) in the coordinates, keyed by the name */
    extra_axes: Record<string, number>
}

export interface WebhooksStatus {
    state: KlippyState
    state_message: string
}

export interface AngleStatus {
    /** Only available for tle5012b sensors while measuring */
    temperature: number | null
}

export interface BedMeshStatus {
    /** Name of the active profile, an empty string if no mesh is active */
    profile_name: string
    mesh_min: [number, number]
    mesh_max: [number, number]
    probed_matrix: number[][]
    mesh_matrix: number[][]
    profiles: Record<string, BedMeshProfile>
}

export interface BedMeshProfile {
    points: number[][]
    mesh_params: {
        min_x: number
        max_x: number
        min_y: number
        max_y: number
        x_count: number
        y_count: number
        mesh_x_pps: number
        mesh_y_pps: number
        algo: 'lagrange' | 'bicubic' | 'direct'
        tension: number
    }
}

export interface BedScrewsStatus {
    is_active: boolean
    state: 'adjust' | 'fine' | null
    current_screw: number
    accepted_screws: number
}

export interface CanbusStatsStatus {
    rx_error: number | null
    tx_error: number | null
    tx_retries: number | null
    /** `unknown` after a shutdown, because the values may be stale */
    bus_state: 'active' | 'warn' | 'passive' | 'off' | 'unknown' | null
}

export interface DisplayStatusStatus {
    progress: number
    message: string | null
}

export interface EndstopPhaseStatus {
    last_home: Record<string, { phase: number; phases: number; mcu_position: number }>
}

export interface ExcludeObjectStatus {
    objects: ExcludeObjectDefinition[]
    current_object: string | null
    excluded_objects: string[]
}

export interface ExcludeObjectDefinition {
    /** Uppercase name of the object */
    name: string
    center?: [number, number] | [number, number, number]
    polygon?: [number, number][]
    /** Additional parameters of EXCLUDE_OBJECT_DEFINE */
    [key: string]: unknown
}

export interface ExtruderStepperStatus {
    pressure_advance: number
    smooth_time: number
    /** Name of the extruder this stepper is synced to */
    motion_queue: ExtruderKey | null
}

export interface FanStatus {
    speed: number
    rpm: number | null
    /** Kalico only: the PWM value of the fan */
    power?: number
    /** Kalico only: the requested speed (before max_power is applied) */
    value?: number
}

export interface FilamentSensorStatus {
    filament_detected: boolean
    enabled: boolean
}

export interface FirmwareRetractionStatus {
    retract_length: number
    retract_speed: number
    unretract_extra_length: number
    unretract_speed: number
    /** Kalico only */
    z_hop_height?: number
    /** Kalico only */
    unretract_length?: number
    /** Kalico only */
    retract_state?: boolean
    /** Kalico only */
    zhop_state?: boolean
}

export interface GcodeStatus {
    /** All registered commands, with their help text if there is one */
    commands: Record<string, { help?: string }>
}

export interface GcodeButtonStatus {
    state: 'PRESSED' | 'RELEASED'
}

/** The variables of a gcode_macro (variable_* options and SET_GCODE_VARIABLE) */
export type GcodeMacroStatus = Record<string, unknown>

export interface HallFilamentWidthSensorStatus extends FilamentSensorStatus {
    Diameter: number
    Raw: number
    is_active: boolean
    flow_compensation_enabled: boolean
}

export interface HeaterStatus {
    temperature: number
    target: number
    power: number
    /** Kalico only: name of the active PID profile */
    pid_profile?: string
    /** Kalico only: statistics of the control algorithm */
    control_stats?: Record<string, unknown>
}

export interface ExtruderStatus extends HeaterStatus, Partial<ExtruderStepperStatus> {
    can_extrude: boolean
}

export interface HeatersStatus {
    available_heaters: string[]
    available_sensors: string[]
    available_monitors: string[]
}

export interface LedStatus {
    /** Color of each LED as [red, green, blue, white], each from 0 to 1 */
    color_data: [number, number, number, number][]
}

export interface LoadCellStatus {
    is_calibrated: boolean
    counts_per_gram: number | null
    reference_tare_counts: number | null
    tare_counts: number | null
    /** Only available, if the load cell is calibrated and tared */
    force_g?: number
    min_force_g?: number
    max_force_g?: number
    errors: number
    overflows: number
    sample_rate: number
}

export interface LoadCellProbeStatus extends Omit<ProbeStatus, 'last_z_result'>, LoadCellStatus {
    /** Z position of the last tap */
    last_z_result: number | null
    is_last_tap_valid: boolean
}

export interface ManualProbeStatus {
    is_active: boolean
    z_position: number | null
    z_position_lower: number | null
    z_position_upper: number | null
}

export interface McuStatus {
    /** The following fields are available after the MCU is connected */
    mcu_version?: string
    mcu_build_versions?: string
    mcu_constants?: Record<string, string | number>
    /** The build configuration (savedefconfig), null if the firmware doesn't provide it */
    mcu_kconfig?: string | null
    /** Statistics of the MCU connection, e.g. `freq`, `mcu_awake`, `mcu_task_avg`, `bytes_write` */
    last_stats?: Record<string, number>
    /** Kalico only: name of the firmware application */
    app?: string
    /** Kalico only: true if a non critical MCU is disconnected */
    non_critical_disconnected?: boolean
}

export interface MenuStatus {
    timeout: number
    running: boolean
    rows: number
    cols: number
}

export interface MotionReportStatus {
    live_position: KlipperCoordinate
    live_velocity: number
    live_extruder_velocity: number
    steppers: string[]
    trapq: string[]
}

/** Status of output_pin, pwm_tool, pwm_cycle_time and servo objects */
export interface OutputPinStatus {
    value: number
}

export interface Palette2Status {
    ping: number | null
    remaining_load_length: number
    is_splicing: boolean
}

export interface PauseResumeStatus {
    is_paused: boolean
}

export type PrintStatsState = 'standby' | 'printing' | 'paused' | 'complete' | 'cancelled' | 'error'

export interface PrintStatsStatus {
    filename: string
    total_duration: number
    print_duration: number
    filament_used: number
    state: PrintStatsState
    message: string
    /** Set by SET_PRINT_STATS_INFO */
    info: {
        total_layer: number | null
        current_layer: number | null
    }
}

export interface ProbeStatus {
    name: string
    /** Result of the last QUERY_PROBE, truthy if the probe was triggered */
    last_query: boolean | number
    last_probe_position: KlipperCoordinate
    /** @deprecated use last_probe_position */
    last_z_result: number
}

export interface QueryEndstopsStatus {
    /** Result of the last QUERY_ENDSTOPS, truthy if the endstop was triggered */
    last_query: Record<string, number>
}

export interface SaveVariablesStatus {
    variables: Record<string, unknown>
}

export interface ScrewsTiltAdjustStatus {
    error: boolean
    max_deviation: number | null
    results: Record<string, ScrewsTiltAdjustResult>
}

export interface ScrewsTiltAdjustResult {
    z: number
    sign: 'CW' | 'CCW'
    /** Turns and minutes, e.g. `01:15` */
    adjust: string
    is_base: boolean
}

export interface SkewCorrectionStatus {
    current_profile_name: string
}

export interface StepperEnableStatus {
    steppers: Record<string, boolean>
}

/** Status of bme280, aht10, htu21d, sht3x, lm75, temperature_host and temperature_combined sensors */
export interface TemperatureSensorReadingStatus {
    temperature: number
    humidity?: number
    pressure?: number
    gas?: number
}

export interface TemperatureFanStatus extends FanStatus {
    temperature: number
    target: number
}

export interface TemperatureSensorStatus {
    temperature: number
    measured_min_temp: number
    measured_max_temp: number
}

export interface TemperatureProbeStatus extends TemperatureSensorStatus {
    in_calibration: boolean
    estimated_expansion: number
    compensation_enabled: boolean
}

export interface TmcStatus {
    mcu_phase_offset: number | null
    phase_offset_position: number | null
    run_current: number
    hold_current: number
    /** Non zero fields of the last driver status query, null if the driver is not enabled */
    drv_status: Record<string, number> | null
    temperature: number | null
}

export type DualCarriageMode = 'INACTIVE' | 'PRIMARY' | 'COPY' | 'MIRROR'

export interface DualCarriageStatus {
    carriages: Record<string, DualCarriageMode>
    /** Only available with exactly two dual carriages */
    carriage_0?: DualCarriageMode
    carriage_1?: DualCarriageMode
}

export interface VirtualSdcardStatus {
    file_path: string | null
    progress: number
    is_active: boolean
    file_position: number
    file_size: number
}

export interface ZThermalAdjustStatus {
    temperature: number
    measured_min_temp: number
    measured_max_temp: number
    current_z_adjust: number
    z_adjust_ref_temperature: number
    enabled: boolean
}

/** Status of z_tilt and quad_gantry_level */
export interface ZTiltStatus {
    applied: boolean
}
