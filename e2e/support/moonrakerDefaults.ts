import type { RPCMethods, RPCParams, RPCResult } from '@/types/moonraker'
import type { PrinterInfo, PrinterObjectsStatus } from '@/types/moonraker/PrinterRPC'
import type { ServerInfo } from '@/types/moonraker/ServerRPC'
import { NAMESPACE_NOT_FOUND } from '@/types/moonraker'
import { MoonrakerError } from './moonrakerError'

/*
 * Default data of a ready printer without a running print.
 * Based on the responses of https://github.com/mainsail-crew/virtual-klipper-printer, reduced to what Mainsail needs.
 */

/** A fixed result or a function, that gets the params and returns the result or throws a MoonrakerError */
export type MockResponse<M extends RPCMethods> = RPCResult<M> | ((params: RPCParams<M>) => RPCResult<M>)
export type MockResponses = { [M in RPCMethods]?: MockResponse<M> }

/** The namespaces exist, so Mainsail doesn't handle the printer as a new installation */
const databaseNamespaces: Record<string, unknown> = {
    mainsail: { initVersion: '2.20.0' },
    maintenance: {},
    history_notes: {},
}

const temperatureHistory = {
    temperatures: [20, 20, 20],
    targets: [0, 0, 0],
    powers: [0, 0, 0],
}

export const serverInfo: ServerInfo = {
    klippy_connected: true,
    klippy_state: 'ready',
    components: [
        'database',
        'file_manager',
        'machine',
        'data_store',
        'job_queue',
        'history',
        'announcements',
        'webcam',
    ],
    failed_components: [],
    registered_directories: ['config', 'logs', 'gcodes'],
    warnings: [],
    websocket_count: 1,
    moonraker_version: 'v0.10.0-0-g0000000',
    api_version: [1, 5, 0],
    api_version_string: '1.5.0',
}

export const printerInfo: PrinterInfo = {
    state: 'ready',
    state_message: 'Printer is ready',
    hostname: 'mock-printer',
    klipper_path: '/home/printer/klipper',
    python_path: '/home/printer/klippy-env/bin/python',
    process_id: 100,
    user_id: 1000,
    group_id: 1000,
    log_file: '/home/printer/printer_data/logs/klippy.log',
    config_file: '/home/printer/printer_data/config/printer.cfg',
    software_version: 'v0.13.0-0-g0000000',
    cpu_info: '4 core ?',
}

export const defaultPrinterObjects: PrinterObjectsStatus = {
    webhooks: { state: 'ready', state_message: 'Printer is ready' },
    configfile: {
        config: {},
        settings: {
            printer: {
                kinematics: 'cartesian',
                max_velocity: 100,
                max_accel: 100,
                max_z_velocity: 5,
                max_z_accel: 100,
                minimum_cruise_ratio: 0.5,
                square_corner_velocity: 5,
            },
            virtual_sdcard: { path: '~/printer_data/gcodes', on_error_gcode: '' },
            pause_resume: { recover_velocity: 50 },
            'gcode_macro pause': { gcode: 'PAUSE_BASE', rename_existing: 'PAUSE_BASE', description: 'G-Code macro' },
            'gcode_macro resume': { gcode: 'RESUME_BASE', rename_existing: 'RESUME_BASE', description: 'G-Code macro' },
            'gcode_macro cancel_print': {
                gcode: 'CANCEL_PRINT_BASE',
                rename_existing: 'CANCEL_PRINT_BASE',
                description: 'G-Code macro',
            },
        },
        warnings: [],
        save_config_pending: false,
        save_config_pending_items: {},
    },
    gcode: { commands: { G28: {}, M112: {}, FIRMWARE_RESTART: { help: 'Restart firmware, host, and reload config' } } },
    heaters: {
        available_heaters: ['heater_bed', 'extruder'],
        available_sensors: ['heater_bed', 'extruder'],
        available_monitors: [],
    },
    extruder: {
        temperature: 20,
        target: 0,
        power: 0,
        can_extrude: false,
        pressure_advance: 0.1,
        smooth_time: 0.01,
        motion_queue: null,
    },
    heater_bed: { temperature: 20, target: 0, power: 0 },
    fan: { speed: 0, rpm: null },
    toolhead: {
        homed_axes: '',
        axis_minimum: [0, 0, 0, 0],
        axis_maximum: [300, 300, 250, 0],
        print_time: 0,
        stalls: 0,
        estimated_print_time: 0,
        extruder: 'extruder',
        position: [0, 0, 0, 0],
        max_velocity: 100,
        max_accel: 100,
        minimum_cruise_ratio: 0.5,
        square_corner_velocity: 5,
    },
    gcode_move: {
        speed_factor: 1,
        speed: 1500,
        extrude_factor: 1,
        absolute_coordinates: true,
        absolute_extrude: true,
        homing_origin: [0, 0, 0, 0],
        position: [0, 0, 0, 0],
        gcode_position: [0, 0, 0, 0],
    },
    motion_report: {
        live_position: [0, 0, 0, 0],
        live_velocity: 0,
        live_extruder_velocity: 0,
        steppers: ['extruder', 'stepper_x', 'stepper_y', 'stepper_z'],
        trapq: ['extruder', 'toolhead'],
    },
    print_stats: {
        filename: '',
        total_duration: 0,
        print_duration: 0,
        filament_used: 0,
        state: 'standby',
        message: '',
        info: { total_layer: null, current_layer: null },
    },
    virtual_sdcard: { file_path: null, progress: 0, is_active: false, file_position: 0, file_size: 0 },
    display_status: { progress: 0, message: null },
    pause_resume: { is_paused: false },
    idle_timeout: { state: 'Idle', printing_time: 0 },
    exclude_object: { objects: [], excluded_objects: [], current_object: null },
    'gcode_macro PAUSE': {},
    'gcode_macro RESUME': {},
    'gcode_macro CANCEL_PRINT': {},
}

/** The printer.objects.* methods are missing here, because the mock answers them with its printer objects */
export const defaultResponses: MockResponses = {
    'server.connection.identify': { connection_id: 1 },
    'server.info': serverInfo,
    'server.config': { config: { server: { host: '0.0.0.0', port: 7125 } }, orig: {}, files: [] },
    'server.gcode_store': { gcode_store: [] },
    'server.temperature_store': { extruder: temperatureHistory, heater_bed: temperatureHistory },
    'server.database.list': { namespaces: Object.keys(databaseNamespaces), backups: [] },
    'server.database.get_item': ({ namespace, key }) => {
        if (key !== undefined || !(namespace in databaseNamespaces))
            throw new MoonrakerError(NAMESPACE_NOT_FOUND, `Namespace ${namespace} not found`)

        return { namespace, key: null, value: databaseNamespaces[namespace] }
    },
    'server.database.post_item': (params) => params,
    'server.files.get_directory': (params) => ({
        dirs: [],
        files: [],
        disk_usage: { total: 32_000_000_000, used: 8_000_000_000, free: 24_000_000_000 },
        root_info: { name: params?.path?.split('/')[0] ?? 'gcodes', permissions: 'rw' },
    }),
    'server.history.list': { count: 0, jobs: [] },
    'server.history.totals': {
        job_totals: {
            total_jobs: 0,
            total_time: 0,
            total_print_time: 0,
            total_filament_used: 0,
            longest_job: 0,
            longest_print: 0,
        },
        auxiliary_totals: [],
    },
    'server.job_queue.status': { queued_jobs: [], queue_state: 'ready' },
    'server.announcements.list': { entries: [], feeds: ['moonraker', 'klipper', 'mainsail'] },
    'server.webcams.list': { webcams: [] },
    'machine.system_info': {
        system_info: {
            provider: 'systemd_dbus',
            cpu_info: {
                cpu_count: 4,
                bits: '64bit',
                processor: 'aarch64',
                cpu_desc: '',
                serial_number: '',
                hardware_desc: '',
                model: '',
                total_memory: 4_000_000,
                memory_units: 'kB',
            },
            sd_info: {},
            distribution: {
                name: 'Debian GNU/Linux 12 (bookworm)',
                id: 'debian',
                version: '12',
                version_parts: { major: '12', minor: '', build_number: '' },
                like: '',
                codename: 'bookworm',
            },
            available_services: ['klipper', 'moonraker'],
            instance_ids: { moonraker: 'moonraker', klipper: 'klipper' },
            service_state: {
                klipper: { active_state: 'active', sub_state: 'running' },
                moonraker: { active_state: 'active', sub_state: 'running' },
            },
            virtualization: { virt_type: 'none', virt_identifier: 'none' },
            python: { version: [3, 12, 0, 'final', 0], version_string: '3.12.0' },
            network: {},
            canbus: {},
        },
    },
    'machine.proc_stats': {
        moonraker_stats: [{ time: 0, cpu_usage: 1, memory: 60_000, mem_units: 'kB' }],
        throttled_state: null,
        cpu_temp: 45,
        network: {},
        system_cpu_usage: { cpu: 4 },
        system_memory: { total: 4_000_000, available: 3_000_000, used: 1_000_000 },
        system_uptime: 3600,
        websocket_connections: 1,
    },
    'printer.info': printerInfo,
}
