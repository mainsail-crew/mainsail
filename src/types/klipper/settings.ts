/**
 * Klipper config settings types
 *
 * These types describe `configfile.settings`: the parsed config options of each section, keyed by the
 * lowercase section and option name. Klipper includes options with a default value even if they are not
 * set in the config file, options without a default (`None`) are only included if they are set.
 * The value types follow the config parser: numbers for int/float options, booleans, lists for list options
 * and strings for everything else (choices are reported as the configured string).
 *
 * The types were checked against the config parsing of the Klipper source (klippy/).
 * Options that only exist in Kalico (a Klipper fork) are optional and marked as such.
 *
 * @see https://www.klipper3d.org/Config_Reference.html
 */

import type { ExtruderKey, TmcKey } from './status'
import type {
    AfcBufferSettings,
    AfcButtonSettings,
    AfcExtruderSettings,
    AfcFormTipSettings,
    AfcHubSettings,
    AfcLaneSettings,
    AfcLedSettings,
    AfcPrepSettings,
    AfcSettings,
    AfcStepperSettings,
} from './afc'
import type {
    KalicoConstantsSettings,
    KalicoDangerOptionsSettings,
    KalicoZCalibrationSettings,
    KalicoZTiltNgSettings,
} from './kalico'
import type { BeaconModelSettings, BeaconSettings, CartographerScannerSettings } from './extensions'

type KnownConfigSettings = {
    [key in ExtruderKey]: ExtruderSettings
} & {
    mcu: McuSettings
    [key: `mcu ${string}`]: McuSettings
    printer: PrinterSettings
    [key: `stepper_${string}`]: StepperSettings
    [key: `extruder_stepper ${string}`]: ExtruderStepperSettings
    [key: Lowercase<TmcKey>]: TmcSettings

    heater_bed: HeaterSettings
    [key: `heater_generic ${string}`]: HeaterSettings
    [key: `verify_heater ${string}`]: VerifyHeaterSettings
    [key: `temperature_sensor ${string}`]: TemperatureSensorSettings
    [key: `temperature_fan ${string}`]: TemperatureFanSettings
    [key: `temperature_probe ${string}`]: TemperatureProbeSettings
    z_thermal_adjust: ZThermalAdjustSettings

    fan: FanSettings
    [key: `fan_generic ${string}`]: FanSettings
    [key: `heater_fan ${string}`]: HeaterFanSettings
    [key: `controller_fan ${string}`]: ControllerFanSettings
    [key: `output_pin ${string}`]: OutputPinSettings
    [key: `pwm_tool ${string}`]: PwmToolSettings
    [key: `pwm_cycle_time ${string}`]: PwmCycleTimeSettings
    [key: `static_pwm_clock ${string}`]: StaticPwmClockSettings
    [key: `servo ${string}`]: ServoSettings
    [key: `${'led' | 'neopixel' | 'dotstar' | 'pca9533' | 'pca9632'} ${string}`]: LedSettings

    [key: `gcode_macro ${string}`]: GcodeMacroSettings
    [key: `gcode_button ${string}`]: GcodeButtonSettings
    [key: `display_template ${string}`]: DisplayTemplateSettings
    [key: `filament_switch_sensor ${string}`]: FilamentSwitchSensorSettings
    [key: `filament_motion_sensor ${string}`]: FilamentMotionSensorSettings

    probe: ProbeSettings
    bltouch: BltouchSettings
    smart_effector: SmartEffectorSettings
    [key: `probe_eddy_current ${string}`]: ProbeEddyCurrentSettings
    bed_mesh: BedMeshSettings
    [key: `bed_mesh ${string}`]: BedMeshProfileSettings
    bed_screws: BedScrewsSettings
    screws_tilt_adjust: ScrewsTiltAdjustSettings
    z_tilt: ZTiltSettings
    quad_gantry_level: QuadGantryLevelSettings
    delta_calibrate: DeltaCalibrateSettings
    safe_z_home: SafeZHomeSettings
    axis_twist_compensation: AxisTwistCompensationSettings
    input_shaper: InputShaperSettings
    [key: `endstop_phase ${string}`]: EndstopPhaseSettings
    load_cell: LoadCellSettings
    [key: `load_cell ${string}`]: LoadCellSettings

    board_pins: BoardPinsSettings
    [key: `board_pins ${string}`]: BoardPinsSettings
    exclude_object: ExcludeObjectSettings
    firmware_retraction: FirmwareRetractionSettings
    force_move: ForceMoveSettings
    gcode_arcs: GcodeArcsSettings
    idle_timeout: IdleTimeoutSettings
    pause_resume: PauseResumeSettings
    respond: RespondSettings
    virtual_sdcard: VirtualSdcardSettings

    // Kalico
    danger_options: KalicoDangerOptionsSettings
    constants: KalicoConstantsSettings
    z_calibration: KalicoZCalibrationSettings
    z_tilt_ng: KalicoZTiltNgSettings

    // third party extensions
    beacon: BeaconSettings
    [key: `beacon model ${string}`]: BeaconModelSettings
    cartographer: CartographerScannerSettings
    scanner: CartographerScannerSettings

    afc: AfcSettings
    afc_prep: AfcPrepSettings
    afc_form_tip: AfcFormTipSettings
    [key: `afc_extruder ${string}`]: AfcExtruderSettings
    [key: `afc_buffer ${string}`]: AfcBufferSettings
    [key: `afc_led ${string}`]: AfcLedSettings
    [key: `afc_lane ${string}`]: AfcLaneSettings
    [key: `afc_stepper ${string}`]: AfcStepperSettings
    [key: `afc_hub ${string}`]: AfcHubSettings
    [key: `afc_button ${string}`]: AfcButtonSettings
}

/**
 * The parsed config settings, keyed by the lowercase section name.
 * All sections are optional, unknown sections (e.g. of other extensions) are untyped.
 */
export type KlipperConfigSettings = Partial<KnownConfigSettings> & {
    [section: string]: Record<string, unknown> | undefined
}

/** Options of a SPI bus (only included if the section uses software SPI or sets them) */
export interface SpiSettings {
    spi_speed?: number
    spi_bus?: string
    spi_software_sclk_pin?: string
    spi_software_mosi_pin?: string
    spi_software_miso_pin?: string
}

/** Options of an I2C bus */
export interface I2cSettings {
    i2c_mcu?: string
    i2c_speed?: number
    i2c_address?: number
    i2c_bus?: string
    i2c_software_scl_pin?: string
    i2c_software_sda_pin?: string
}

/** Sensor types, that are built into Klipper. Custom [thermistor] and [adc_temperature] sections add more. */
export type KnownSensorType =
    | 'EPCOS 100K B57560G104F'
    | 'ATC Semitec 104GT-2'
    | 'ATC Semitec 104NT-4-R025H42G'
    | 'Generic 3950'
    | 'Honeywell 100K 135-104LAG-J01'
    | 'NTC 100K MGB18-104F39050L32'
    | 'SliceEngineering 450'
    | 'TDK NTCG104LH104JT1'
    | 'AD595'
    | 'AD597'
    | 'AD8494'
    | 'AD8495'
    | 'AD8496'
    | 'AD8497'
    | 'PT100 INA826'
    | 'PT1000'
    | 'MAX6675'
    | 'MAX31855'
    | 'MAX31856'
    | 'MAX31865'
    | 'BME280'
    | 'AHT10'
    | 'AHT1X'
    | 'AHT2X'
    | 'AHT3X'
    | 'HTU21D'
    | 'SI7013'
    | 'SI7020'
    | 'SI7021'
    | 'SHT21'
    | 'SHT3X'
    | 'LM75'
    | 'DS18B20'
    | 'temperature_mcu'
    | 'temperature_host'
    | 'temperature_combined'

// `string & {}` keeps the autocompletion of the known sensor types
export type SensorType = KnownSensorType | (string & {})

/** Options of a temperature sensor. The sensor specific options depend on the sensor_type. */
export interface TemperatureSensorBaseSettings extends SpiSettings, I2cSettings {
    sensor_type: SensorType
    min_temp: number
    max_temp: number
    /** Thermistors, adc_temperature and spi sensors */
    sensor_pin?: string
    /** Thermistors */
    pullup_resistor?: number
    /** Thermistors */
    inline_resistor?: number
    /** temperature_mcu and DS18B20 */
    sensor_mcu?: string
    /** DS18B20 */
    serial_no?: string
    /** temperature_combined */
    sensor_list?: string[]
    /** temperature_combined */
    combination_method?: 'min' | 'max' | 'mean'
    /** temperature_combined */
    maximum_deviation?: number
    /** Other sensor specific options, e.g. `rtd_nominal_r` or `bme280_iir_filter` */
    [key: string]: unknown
}

export interface TemperatureSensorSettings extends TemperatureSensorBaseSettings {
    gcode_id?: string
}

export interface HeaterSettings extends TemperatureSensorBaseSettings {
    heater_pin: string
    control: 'watermark' | 'pid'
    max_power: number
    smooth_time: number
    pwm_cycle_time: number
    min_extrude_temp: number
    /** Only with control: watermark */
    max_delta?: number
    /** Only with control: pid */
    pid_kp?: number
    /** Only with control: pid */
    pid_ki?: number
    /** Only with control: pid */
    pid_kd?: number
    /** Kalico only */
    pid_version?: number
}

export interface VerifyHeaterSettings {
    hysteresis: number
    max_error: number
    heating_gain: number
    check_gain_time: number
}

export interface McuSettings {
    /** Only for MCUs connected via serial/USB */
    serial?: string
    /** Only for MCUs connected via a serial port */
    baud?: number
    /** Only for MCUs connected via CAN bus */
    canbus_uuid?: string
    /** Only for MCUs connected via CAN bus */
    canbus_interface?: string
    restart_method?: 'arduino' | 'cheetah' | 'command' | 'rpi_usb'
    /** Kalico only */
    is_non_critical?: boolean
    /** Kalico only */
    reconnect_interval?: number
}

/** The kinematics of Klipper, Kalico adds the limited_* kinematics */
export type PrinterKinematics =
    | 'cartesian'
    | 'corexy'
    | 'corexz'
    | 'delta'
    | 'deltesian'
    | 'generic_cartesian'
    | 'hybrid_corexy'
    | 'hybrid_corexz'
    | 'polar'
    | 'rotary_delta'
    | 'winch'
    | 'none'
    | 'limited_cartesian'
    | 'limited_corexy'
    | 'limited_corexz'

export interface PrinterSettings {
    kinematics: PrinterKinematics
    max_velocity: number
    max_accel: number
    minimum_cruise_ratio: number
    /** @deprecated Only in older Klipper versions, replaced by minimum_cruise_ratio */
    max_accel_to_decel?: number
    square_corner_velocity: number
    /** Not available for kinematics without a z axis limit (e.g. winch) */
    max_z_velocity?: number
    max_z_accel?: number
    /** Delta kinematics */
    delta_radius?: number
    /** Delta kinematics */
    print_radius?: number
    /** Delta, deltesian and rotary delta kinematics */
    minimum_z_position?: number
    /** Polar kinematics */
    max_angular_velocity?: number
}

export interface StepperBaseSettings {
    step_pin: string
    dir_pin: string
    enable_pin?: string
    rotation_distance: number
    microsteps: number
    full_steps_per_rotation: number
    gear_ratio: [number, number][]
    step_pulse_duration?: number
}

export interface StepperSettings extends StepperBaseSettings {
    endstop_pin: string
    position_endstop: number
    position_min: number
    position_max: number
    homing_speed: number
    second_homing_speed: number
    homing_retract_speed: number
    homing_retract_dist: number
    homing_positive_dir: boolean
    /** Delta kinematics */
    arm_length?: number
    /** Delta kinematics */
    angle?: number
    /** Kalico only */
    use_sensorless_homing?: boolean
    /** Kalico only */
    min_home_dist?: number
}

export interface ExtruderStepperSettings extends StepperBaseSettings {
    /** Name of the extruder this stepper is synced to */
    extruder: string
    pressure_advance: number
    pressure_advance_smooth_time: number
}

export interface ExtruderSettings extends HeaterSettings, Partial<StepperBaseSettings> {
    nozzle_diameter: number
    filament_diameter: number
    max_extrude_cross_section: number
    max_extrude_only_velocity: number
    max_extrude_only_accel: number
    max_extrude_only_distance: number
    instantaneous_corner_velocity: number
    /** Only for extruders with a stepper */
    pressure_advance?: number
    /** Only for extruders with a stepper */
    pressure_advance_smooth_time?: number
    /** Kalico only */
    per_move_pressure_advance?: boolean
}

export interface TmcSettings extends SpiSettings {
    run_current: number
    hold_current?: number
    sense_resistor?: number
    /** tmc2240 and tmc5262 */
    rref?: number
    /** tmc2660 */
    idle_current_percent?: number
    interpolate: boolean
    stealthchop_threshold?: number
    coolstep_threshold?: number
    high_velocity_threshold?: number
    /** SPI drivers */
    cs_pin?: string
    chain_position?: number
    chain_length?: number
    /** UART drivers */
    uart_pin?: string
    tx_pin?: string
    select_pins?: string[]
    uart_address?: number
    diag_pin?: string
    diag0_pin?: string
    diag1_pin?: string
    /** Driver register fields, e.g. `driver_sgthrs` */
    [key: `driver_${string}`]: number | boolean | undefined
    /** Kalico only */
    home_current?: number
    /** Kalico only */
    current_change_dwell_time?: number
}

export interface FanSettings {
    pin: string
    max_power: number
    kick_start_time: number
    off_below: number
    cycle_time: number
    hardware_pwm: boolean
    shutdown_speed: number
    enable_pin?: string
    tachometer_pin?: string
    /** Only with a tachometer_pin */
    tachometer_ppr?: number
    /** Only with a tachometer_pin */
    tachometer_poll_interval?: number
}

export interface HeaterFanSettings extends FanSettings {
    heater: string[]
    heater_temp: number
    fan_speed: number
}

export interface ControllerFanSettings extends FanSettings {
    fan_speed: number
    idle_speed: number
    idle_timeout: number
    heater: string[]
    stepper?: string[]
}

export interface TemperatureFanSettings extends FanSettings, TemperatureSensorBaseSettings {
    control: 'watermark' | 'pid'
    max_speed: number
    min_speed: number
    target_temp: number
    gcode_id?: string
    /** Only with control: watermark */
    max_delta?: number
    /** Only with control: pid */
    pid_kp?: number
    pid_ki?: number
    pid_kd?: number
    pid_deriv_time?: number
}

export interface OutputPinSettings {
    pin: string
    pwm: boolean
    value: number
    shutdown_value: number
    /** Only with pwm: true */
    scale?: number
    /** Only with pwm: true */
    cycle_time?: number
    /** Only with pwm: true */
    hardware_pwm?: boolean
}

export interface PwmToolSettings {
    pin: string
    cycle_time: number
    hardware_pwm: boolean
    scale: number
    maximum_mcu_duration: number
    value: number
    shutdown_value: number
}

export interface PwmCycleTimeSettings {
    pin: string
    cycle_time: number
    scale: number
    value: number
    shutdown_value: number
}

export interface StaticPwmClockSettings {
    pin: string
    frequency: number
}

export interface ServoSettings {
    pin: string
    minimum_pulse_width: number
    maximum_pulse_width: number
    maximum_servo_angle: number
    initial_angle?: number
    initial_pulse_width: number
}

export interface LedSettings {
    /** neopixel */
    pin?: string
    /** neopixel (a list) and pca9632 (a string) */
    color_order?: string[] | string
    /** neopixel and dotstar */
    chain_count?: number
    /** dotstar */
    data_pin?: string
    /** dotstar */
    clock_pin?: string
    /** led */
    red_pin?: string
    green_pin?: string
    blue_pin?: string
    white_pin?: string
    /** led */
    cycle_time?: number
    hardware_pwm?: boolean
    initial_red: number
    initial_green: number
    initial_blue: number
    initial_white: number
}

export interface GcodeMacroSettings {
    gcode: string
    description: string
    rename_existing?: string
    [key: `variable_${string}`]: string | undefined
}

export interface GcodeButtonSettings {
    pin: string
    press_gcode: string
    release_gcode: string
    debounce_delay: number
    analog_range?: [number, number]
    /** Only with analog_range */
    analog_pullup_resistor?: number
}

export interface DisplayTemplateSettings {
    text: string
    [key: `param_${string}`]: string | undefined
}

export interface FilamentSwitchSensorSettings {
    switch_pin: string
    pause_on_runout: boolean
    pause_delay: number
    event_delay: number
    runout_gcode?: string
    insert_gcode?: string
}

export interface FilamentMotionSensorSettings extends FilamentSwitchSensorSettings {
    extruder: string
    detection_length: number
}

export interface ProbeSettings {
    pin: string
    deactivate_on_each_sample: boolean
    activate_gcode: string
    deactivate_gcode: string
    x_offset: number
    y_offset: number
    z_offset: number
    speed: number
    lift_speed: number
    samples: number
    sample_retract_dist: number
    samples_result: 'average' | 'median'
    samples_tolerance: number
    samples_tolerance_retries: number
    /** Kalico only */
    drop_first_result?: boolean
}

export interface BltouchSettings extends Omit<
    ProbeSettings,
    'pin' | 'deactivate_on_each_sample' | 'activate_gcode' | 'deactivate_gcode'
> {
    sensor_pin: string
    control_pin: string
    stow_on_each_sample: boolean
    probe_with_touch_mode: boolean
    pin_up_reports_not_triggered: boolean
    pin_up_touch_mode_reports_triggered: boolean
    pin_move_time: number
    set_output_mode?: '5V' | 'OD'
}

export interface SmartEffectorSettings extends ProbeSettings {
    probe_accel: number
    recovery_time: number
    control_pin?: string
}

export interface ProbeEddyCurrentSettings extends I2cSettings {
    sensor_type: 'ldc1612'
    z_offset: number
    descend_z: number
    x_offset: number
    y_offset: number
    tap_z_offset: number
    tap_threshold: number
    reg_drive_current: number
    frequency: number
    max_sensor_hz: number
    intb_pin?: string
    speed: number
    lift_speed: number
    samples: number
    sample_retract_dist: number
    samples_result: 'average' | 'median'
    samples_tolerance: number
    samples_tolerance_retries: number
}

/** Options of the probe points helper, that is used by z_tilt, quad_gantry_level, delta_calibrate etc. */
export interface ProbePointsSettings {
    horizontal_move_z: number
    speed: number
    /** Kalico only */
    adaptive_horizontal_move_z?: boolean
    /** Kalico only */
    min_horizontal_move_z?: number
    /** Kalico only */
    use_probe_xy_offsets?: boolean
    /** Kalico only */
    enforce_lift_speed?: boolean
}

export interface BedMeshSettings {
    speed: number
    horizontal_move_z: number
    /** Rectangular beds */
    mesh_min?: [number, number]
    /** Rectangular beds */
    mesh_max?: [number, number]
    /** Rectangular beds, one or two values */
    probe_count?: number[]
    /** Round beds */
    mesh_radius?: number
    /** Round beds */
    mesh_origin?: [number, number]
    /** Round beds */
    round_probe_count?: number
    /** One or two values */
    mesh_pps: number[]
    algorithm: 'lagrange' | 'bicubic'
    bicubic_tension: number
    zero_reference_position?: [number, number]
    fade_start: number
    fade_end: number
    fade_target?: number
    split_delta_z: number
    move_check_distance: number
    adaptive_margin: number
    scan_overshoot: number
    [key: `faulty_region_${number}_${'min' | 'max'}`]: [number, number] | undefined
}

/** A saved bed mesh profile (section `bed_mesh <profile>`) */
export interface BedMeshProfileSettings {
    version: number
    points: number[][]
    min_x: number
    max_x: number
    min_y: number
    max_y: number
    x_count: number
    y_count: number
    mesh_x_pps: number
    mesh_y_pps: number
    algo: string
    tension: number
}

export interface BedScrewsSettings {
    speed: number
    probe_speed: number
    horizontal_move_z: number
    probe_height: number
    [key: `screw${number}`]: [number, number] | undefined
    [key: `screw${number}_name`]: string | undefined
    [key: `screw${number}_fine_adjust`]: [number, number] | undefined
}

export interface ScrewsTiltAdjustSettings extends ProbePointsSettings {
    screw_thread: 'CW-M3' | 'CCW-M3' | 'CW-M4' | 'CCW-M4' | 'CW-M5' | 'CCW-M5' | 'CW-M6' | 'CCW-M6'
    [key: `screw${number}`]: [number, number] | undefined
    [key: `screw${number}_name`]: string | undefined
}

export interface ZTiltSettings extends ProbePointsSettings {
    z_positions: [number, number][]
    points: [number, number][]
    retries: number
    retry_tolerance: number
    /** Kalico only */
    increasing_threshold?: number
}

export interface QuadGantryLevelSettings extends ProbePointsSettings {
    gantry_corners: [number, number][]
    points: [number, number][]
    max_adjust: number
    retries: number
    retry_tolerance: number
}

export interface DeltaCalibrateSettings extends ProbePointsSettings {
    radius: number
}

export interface SafeZHomeSettings {
    home_xy_position: [number, number]
    z_hop: number
    z_hop_speed: number
    speed: number
    move_to_previous: boolean
    /** Kalico only */
    home_y_before_x?: boolean
}

export interface AxisTwistCompensationSettings {
    horizontal_move_z: number
    speed: number
    z_compensations: number[]
    zy_compensations: number[]
    calibrate_start_x?: number
    calibrate_end_x?: number
    calibrate_y?: number
    compensation_start_x?: number
    compensation_end_x?: number
    calibrate_start_y?: number
    calibrate_end_y?: number
    calibrate_x?: number
    compensation_start_y?: number
    compensation_end_y?: number
}

export type InputShaperType = 'zv' | 'mzv' | 'zvd' | 'ei' | '2hump_ei' | '3hump_ei'

export interface InputShaperSettings {
    shaper_type: InputShaperType
    shaper_type_x: InputShaperType
    shaper_type_y: InputShaperType
    shaper_freq_x: number
    shaper_freq_y: number
    damping_ratio_x: number
    damping_ratio_y: number
}

export interface EndstopPhaseSettings {
    endstop_align_zero: boolean
    endstop_accuracy?: number
    trigger_phase?: [number, number]
}

export interface LoadCellSettings extends SpiSettings {
    sensor_type: 'hx711' | 'hx717' | 'ads1220' | 'cs1237' | 'ads131m02' | 'ads131m04'
    sensor_orientation: 'normal' | 'inverted'
    counts_per_gram?: number
    reference_tare_counts?: number
    /** hx71x and cs1237 */
    dout_pin?: string
    /** hx71x and cs1237 */
    sclk_pin?: string
    /** ads1220, ads131m0x and spi sensors */
    cs_pin?: string
    /** ads1220 and ads131m0x */
    data_ready_pin?: string
    sample_rate?: number | string
    gain?: number | string
    /** ads1220 */
    pga_bypass?: boolean
    /** ads1220 */
    input_mux?: string
    /** ads1220 */
    vref?: string
}

export interface TemperatureProbeSettings extends TemperatureSensorBaseSettings {
    speed?: number
    horizontal_move_z: number
    resting_z: number
    calibration_position?: [number, number, number]
    calibration_bed_temp?: number
    calibration_extruder_temp?: number
    extruder_heating_z: number
    smooth_time: number
    calibration_temp: number
    max_validation_temp: number
    drift_calibration_min_temp: number
    drift_calibration?: number[][]
}

export interface ZThermalAdjustSettings extends TemperatureSensorBaseSettings {
    temp_coeff: number
    z_adjust_off_above: number
    max_z_adjustment: number
    smooth_time: number
}

export interface BoardPinsSettings {
    mcu: string[]
    aliases: [string, string][]
    [key: `aliases_${string}`]: [string, string][] | undefined
}

export interface ExcludeObjectSettings {
    /** Kalico only */
    enable_exclude_object?: boolean
}

export interface FirmwareRetractionSettings {
    retract_length: number
    retract_speed: number
    unretract_extra_length: number
    unretract_speed: number
    /** Kalico only */
    z_hop_height?: number
    /** Kalico only */
    clear_zhop_on_z_moves?: boolean
}

export interface ForceMoveSettings {
    enable_force_move: boolean
}

export interface GcodeArcsSettings {
    resolution: number
}

export interface IdleTimeoutSettings {
    gcode: string
    timeout: number
}

export interface PauseResumeSettings {
    recover_velocity: number
}

export interface RespondSettings {
    default_type: 'echo' | 'command' | 'error'
    default_prefix: string
    /** Kalico only */
    enable_respond?: boolean
}

export interface VirtualSdcardSettings {
    path: string
    on_error_gcode: string
    /** Kalico only */
    with_subdirs?: boolean
}
