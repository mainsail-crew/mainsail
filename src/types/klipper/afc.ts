/**
 * AFC (Armored Turtle Automated Filament Control) types
 *
 * AFC is a Klipper extension for multi material units like the Box Turtle, Night Owl or Quattro Box.
 * The status types were checked against the `get_status()` methods of the AFC source (extras/AFC*.py).
 *
 * @see https://github.com/ArmoredTurtle/AFC-Klipper-Add-On
 */

import type { LedStatus } from './status'

/** Name of an AFC unit object, e.g. `AFC_BoxTurtle Turtle_1` */
export type AfcUnitKey = `AFC_${
    'BoxTurtle' | 'NightOwl' | 'QuattroBox' | 'HTLF' | 'EMU' | 'OpenAMS' | 'Claymore' | 'vivid'} ${string}`

/** State of AFC and of the AFC extruders */
export type AfcState =
    | 'Initialized'
    | 'Idle'
    | 'Error'
    | 'Loading'
    | 'Unloading'
    | 'ToolSwap'
    | 'ToolDock'
    | 'ToolPickup'
    | 'Ejecting'
    | 'Moving'
    | 'Restoring'

/** Status of the `AFC` object */
export interface AfcStatus {
    /** Name of the lane, that is loaded into the toolhead */
    current_load: string | null
    /** Name of the lane, that is currently loading */
    current_lane: string | null
    /** Name of the lane, that will be loaded next */
    next_lane: string | null
    current_state: AfcState
    current_toolchange: number
    number_of_toolchanges: number
    /** URL of the Spoolman server, null if Spoolman is not available */
    spoolman: string | null
    td1_present: boolean
    lane_data_enabled: boolean
    error_state: boolean
    bypass_state: boolean
    quiet_mode: boolean
    position_saved: boolean
    /** Units with lanes as `<type> <name>`, e.g. `Box_Turtle Turtle_1` */
    units: string[]
    lanes: string[]
    /** Tool commands of the lanes, e.g. `T0` */
    maps: string[]
    extruders: string[]
    hubs: string[]
    buffers: string[]
    /** The oldest message of the message queue, empty strings if there is none */
    message: {
        message: string
        type: string
    }
    led_state: boolean
}

/** Status of `AFC_extruder <name>` objects */
export interface AfcExtruderStatus {
    tool_stn: number
    tool_stn_unload: number
    tool_sensor_after_extruder: number
    tool_unload_speed: number
    tool_load_speed: number
    buffer: string | null
    lane_loaded: string | null
    /** Pin of the sensor before the extruder gears, or `buffer` if the buffer is used as sensor */
    tool_start: string | null
    tool_start_status: boolean
    tool_end: string | null
    tool_end_status: boolean
    lanes: string[]
    on_shuttle: boolean
    is_standalone: boolean
    next_pickup: boolean
    status: AfcState
}

export type AfcBufferState = 'Unknown' | 'Advancing' | 'Trailing'

/** Status of `AFC_buffer <name>` objects */
export interface AfcBufferStatus {
    state: AfcBufferState
    lanes: string[]
    enabled: boolean
    /** Rotation distance of the active lane, null if the buffer is disabled or no lane is loaded */
    rotation_distance?: number | null
    active_lane: string | null
    multiplier_high: number
    multiplier_low: number
    multiplier: number
    fault_detection_enabled: boolean
    error_sensitivity: number
    fault_timer: 'Running' | 'Stopped' | null
    distance_to_fault: number | null
    /** Only while the fault detection is tracking */
    filament_error_pos?: number
    /** Only while the fault detection is tracking */
    current_pos?: number
    /** Only for FPS buffers */
    fps_value?: number
    /** Only for FPS buffers */
    smoothed_fps?: number
    /** Only for FPS buffers */
    set_point?: number
}

export type AfcLaneState =
    | 'None'
    | 'Error'
    | 'Loaded'
    | 'Tooled'
    | 'Tool Loaded'
    | 'Tool Loading'
    | 'Tool Unloading'
    | 'HUB Loading'
    | 'Ejecting'
    | 'Calibrating'
    | 'Infinite Runout'

/** Status of `AFC_lane <name>` and `AFC_stepper <name>` objects. Empty until the lane is connected. */
export interface AfcLaneStatus {
    name: string
    unit: string
    hub: string | null
    extruder: string | null
    buffer: string | null
    buffer_status: AfcBufferState | null
    /** Index of the lane in the unit */
    lane: number
    /**
     * Tool command of the lane, e.g. `T0`.
     * A list, if the lane is mapped to multiple tools (not supported by the AFC main branch yet).
     */
    map: string | string[] | null
    load: boolean
    prep: boolean
    /** Only for lanes with a selector sensor */
    selector?: boolean
    tool_loaded: boolean
    loaded_to_hub: boolean
    material: string | null
    remember_spool: boolean
    spool_id: number | null
    color: string | null
    filament_name: string | null
    spool_vendor?: string | null
    multi_color_hexes: string[] | null
    color_mode?: '' | 'coaxial' | 'gradient'
    initial_weight: number | null
    weight: number
    extruder_temp: number | null
    bed_temp: number | null
    runout_lane: string | null
    filament_status: 'In Tool' | 'Ready' | 'Prep' | 'Not Ready'
    /** Color of the filament status LED */
    filament_status_led: string
    status: AfcLaneState
    dist_hub: number
    /** TD-1 transmission distance, an empty string if there is no TD-1 data */
    td1_td: string
    td1_color: string
    td1_scan_time: string
    /** Comma separated names of the lane endstops */
    endstops?: string
}

/** Status of `AFC_hub <name>` objects */
export interface AfcHubStatus {
    state: boolean
    cut: boolean
    cut_cmd: string | null
    cut_dist: number
    cut_clear: number
    cut_min_length: number
    cut_servo_pass_angle: number
    cut_servo_clip_angle: number
    cut_servo_prep_angle: number
    lanes: string[]
    afc_bowden_length: number
}

/** Status of AFC unit objects, e.g. `AFC_BoxTurtle Turtle_1` */
export interface AfcUnitStatus {
    lanes: string[]
    extruders: string[]
    hubs: string[]
    buffers: string[]
}

/** Status of `AFC_led <name>` objects */
export type AfcLedStatus = LedStatus

export interface AfcSettings {
    varfile: string
    long_moves_speed: number
    rev_long_moves_speed_factor: number
    long_moves_accel: number
    short_moves_speed: number
    quiet_moves_speed: number
    short_moves_accel: number
    short_move_dis: number
    max_move_dis: number
    show_quiet_mode: boolean
    global_print_current: number
    enable_sensors_in_gui: boolean
    default_material_temps: string[]
    default_material_type: string
    common_density_values: string[]
    load_to_hub: boolean
    moonraker_port: number
    moonraker_host: string
    moonraker_timeout: number
    assisted_unload: boolean
    pause_when_bypass_active: boolean
    debug: boolean
    trsync_update: boolean
    trsync_timeout: number
    trsync_single_timeout: number
    z_hop: number
    resume_speed: number
    resume_z_speed: number
    led_name: string
    led_fault: string
    led_ready: string
    led_not_ready: string
    led_loading: string
    led_tool_loaded: string
    led_buffer_advancing: string
    led_buffer_trailing: string
    led_buffer_disable: string
    led_spool_illuminate: string
    n20_break_delay_time: number
    tool_max_unload_attempts: number
    tool_homing_distance: number
    tool_max_load_checks: number
    unload_on_runout: boolean
    print_short_stats: boolean
    show_macros: boolean
    error_timeout: number
    auto_home: boolean
    auto_level_macro?: string
    enable_assist: boolean
    enable_assist_weight: number
    debounce_delay: number
    test_extrude_amt: number
    capture_td1_when_loaded: boolean
    disable_weight_check: boolean
    tool_cut: boolean
    tool_cut_cmd: string
    tool_cut_threshold: number
    park: boolean
    park_cmd: string
    poop: boolean
    poop_cmd: string
    kick: boolean
    kick_cmd: string
    wipe: boolean
    wipe_cmd: string
    form_tip: boolean
    form_tip_cmd: string
    [key: string]: unknown
}

export interface AfcPrepSettings {
    enable: boolean
    delay_time: number
    disable_unload_filament_remapping: boolean
    capture_td1_data: boolean
    [key: string]: unknown
}

export interface AfcFormTipSettings {
    ramming_volume: number
    toolchange_temp: number
    unloading_speed_start: number
    unloading_speed: number
    cooling_tube_position: number
    cooling_tube_length: number
    initial_cooling_speed: number
    final_cooling_speed: number
    cooling_moves: number
    use_skinnydip: boolean
    skinnydip_distance: number
    dip_insertion_speed: number
    dip_extraction_speed: number
    melt_zone_pause: number
    cooling_zone_pause: number
    [key: string]: unknown
}

export interface AfcExtruderSettings {
    pin_tool_start?: string
    pin_tool_end?: string
    tool_stn: number
    tool_stn_unload: number
    tool_sensor_after_extruder: number
    tool_unload_speed: number
    tool_load_speed: number
    buffer?: string
    enable_sensors_in_gui: boolean
    debounce_delay: number
    [key: string]: unknown
}

export interface AfcBufferSettings {
    advance_pin: string
    trailing_pin: string
    multiplier_high: number
    multiplier_low: number
    led_index: string
    [key: string]: unknown
}

export interface AfcLedSettings {
    pin: string
    chain_count: number
    color_order: string[]
    initial_red: number
    initial_green: number
    initial_blue: number
    initial_white: number
    [key: string]: unknown
}

export interface AfcLaneSettings {
    unit: string
    map?: string
    dist_hub: number
    park_dist: number
    led_index: string
    afc_motor_rwd: string
    afc_motor_fwd: string
    afc_motor_enb: string
    rwd_speed_multiplier: number
    fwd_speed_multiplier: number
    pwm: boolean
    prep: string
    load: string
    led_fault: string
    led_ready: string
    led_not_ready: string
    led_loading: string
    led_unloading: string
    led_tool_loaded: string
    led_spool_index: string
    led_spool_illuminate: string
    long_moves_speed: number
    rev_long_moves_speed_factor: number
    long_moves_accel: number
    quiet_moves_speed: number
    short_moves_speed: number
    short_moves_accel: number
    short_move_dis: number
    max_move_dis: number
    n20_break_delay_time: number
    enable_assist: boolean
    enable_assist_weight: number
    timer_delay: number
    enable_kick_start: boolean
    kick_start_time: number
    delta_movement: number
    spoolrate: number
    load_to_hub: boolean
    enable_sensors_in_gui: boolean
    sensor_to_show?: string
    assisted_unload: boolean
    filament_diameter: number
    filament_density: number
    spool_inner_diameter: number
    spool_outer_diameter: number
    empty_spool_weight: number
    assist_max_motor_rpm: number
    hub?: string
    buffer?: string
    extruder?: string
    debounce_delay: number
    capture_td1_when_loaded: boolean
    td1_device_id?: string
    [key: string]: unknown
}

/** AFC lanes with a stepper motor, they also use the Klipper stepper options */
export interface AfcStepperSettings extends AfcLaneSettings {
    step_pin: string
    dir_pin: string
    enable_pin?: string
    microsteps: number
    rotation_distance: number
    gear_ratio: [number, number][]
    print_current: number
}

export interface AfcHubSettings {
    switch_pin: string
    hub_clear_move_dis: number
    afc_bowden_length: number
    afc_unload_bowden_length: number
    td1_bowden_length: number
    assisted_retract: boolean
    move_dis: number
    cut: boolean
    cut_cmd: string
    cut_servo_name: string
    cut_dist: number
    cut_clear: number
    cut_min_length: number
    cut_servo_pass_angle: number
    cut_servo_clip_angle: number
    cut_servo_prep_angle: number
    cut_confirm: boolean
    enable_sensors_in_gui: boolean
    debounce_delay: number
    [key: string]: unknown
}

export interface AfcButtonSettings {
    pin: string
    long_press_duration: number
    [key: string]: unknown
}
