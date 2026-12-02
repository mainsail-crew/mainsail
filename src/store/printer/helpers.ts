import type { PrinterObjectsStatus } from '@/types/moonraker/PrinterRPC'

/*
 * Constants
 */

/** Printer object types, that are not subscribed */
export const SUBSCRIPTION_BLOCKLIST = ['menu']
export const EXTRUDER_OBJECT = /^extruder\d*$/
/** can_extrude is outdated in the subscription response after a Klipper restart, so it is queried again later */
export const CAN_EXTRUDE_REFRESH_DELAY = 200
export const EMERGENCY_STOP_COMMAND = 'm112'

/*
 * Logging
 */

const LOG_PREFIX = '[Printer]'
export const logDebug = (...args: unknown[]) => window.console.debug(LOG_PREFIX, ...args)
export const logError = (...args: unknown[]) => window.console.error(LOG_PREFIX, ...args)

/*
 * G-Code viewer cache
 */

/** Values of the printer config, that the G-Code viewer caches to show them without a connected printer */
export const gcodeviewerCacheUpdate = (status: PrinterObjectsStatus): Record<string, unknown> => {
    const settings = status.configfile?.settings as Record<string, Record<string, unknown>> | undefined
    const update: Record<string, unknown> = {}

    if (settings?.printer?.kinematics) update.kinematics = settings.printer.kinematics
    if (status.toolhead?.axis_maximum) update.axis_maximum = status.toolhead.axis_maximum
    if (status.toolhead?.axis_minimum) update.axis_minimum = status.toolhead.axis_minimum

    return update
}
