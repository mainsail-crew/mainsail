/**
 * Kalico types
 *
 * Kalico is a fork of Klipper with additional modules. This file contains the printer objects and config
 * sections, that only exist in Kalico. Additional fields of Klipper objects are part of the Klipper types.
 * The status types were checked against the `get_status()` methods of the Kalico source (klippy/extras/).
 *
 * @see https://github.com/KalicoCrew/kalico
 */

export interface KalicoBelayStatus {
    last_state: boolean
    enabled: boolean
}

/** 0: unknown, 1: attached, 2: docked */
export type KalicoDockableProbeState = 0 | 1 | 2

export interface KalicoDockableProbeStatus {
    last_status: KalicoDockableProbeState
    auto_attach_detach: boolean
}

export interface KalicoMixingExtruderStatus {
    /** Comma separated mixing ratios in percent */
    mixing: string
    /** Comma separated MCU positions of the steppers */
    ticks: string
}

export interface KalicoToolsCalibrateStatus {
    /** Position of the calibration sensor as [x, y, z] */
    sensor_location: number[] | null
    /** Result of the last calibration as [x, y, z] */
    last_result: number[] | null
    calibration_probe_inactive: boolean
}

export interface KalicoTradRackStatus {
    curr_lane: number | null
    active_lane: number | null
    next_lane: number | null
    next_tool: number | null
    /** Tool of each lane */
    tool_map: number[]
    selector_homed: boolean
}

export interface KalicoZCalibrationStatus {
    last_query: boolean
    last_z_offset: number
}

export interface KalicoDangerOptionsSettings {
    minimal_logging: boolean
    log_statistics: boolean
    log_config_file_at_startup: boolean
    log_bed_mesh_at_startup: boolean
    log_velocity_limit_changes: boolean
    log_pressure_advance_changes: boolean
    log_shutdown_info: boolean
    log_serial_reader_warnings: boolean
    log_startup_info: boolean
    log_webhook_method_register_messages: boolean
    error_on_unused_config_options: boolean
    allow_plugin_override: boolean
    multi_mcu_trsync_timeout: number
    single_mcu_trsync_timeout: number
    homing_elapsed_distance_tolerance: number
    temp_ignore_limits: boolean
    adc_ignore_limits: boolean
    autosave_includes: boolean
    bgflush_extra_time: number
    homing_start_delay: number
    endstop_sample_time: number
    endstop_sample_count: number
    override_pressure_advance_smooth_time_max: number
    [key: string]: unknown
}

export type KalicoConstantsSettings = Record<string, string | undefined>

export interface KalicoZCalibrationSettings {
    nozzle_xy_position: string
    switch_xy_position: string
    bed_xy_position?: string
    switch_offset: number
    max_deviation?: number
    samples?: number
    samples_tolerance?: number
    samples_tolerance_retries?: number
    samples_result: string
    clearance?: number
    position_min?: number
    speed: number
    lift_speed?: number
    probing_speed?: number
    probing_second_speed?: number
    probing_retract_dist?: number
    probing_first_fast: boolean
    start_gcode: string
    before_switch_gcode: string
    end_gcode: string
    [key: string]: unknown
}

export interface KalicoZTiltNgSettings {
    z_positions: [number, number][]
    retries: number
    retry_tolerance: number
    increasing_threshold: number
    points: [number, number][]
    horizontal_move_z: number
    adaptive_horizontal_move_z: boolean
    min_horizontal_move_z: number
    speed: number
    use_probe_xy_offsets: boolean
    enforce_lift_speed: boolean
    averaging_len: number
    autodetect_delta: number
    z_offsets?: string
    extra_points?: string
    [key: string]: unknown
}
