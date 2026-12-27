import { FileStateFile, FileStateGcodefile } from '@/store/files/types'
import { PrinterStateMacroParams } from '@/store/printer/types'
import {
    mdiAlertOutline,
    mdiCheckboxMarkedCircleOutline,
    mdiCloseCircleOutline,
    mdiFlash,
    mdiGauge,
    mdiLightningBoltOutline,
    mdiMeterElectricOutline,
    mdiProgressClock,
    mdiScale,
    mdiThermometer,
} from '@mdi/js'
import Vue from 'vue'
import { VColorPickerColor } from '@/types/vuetify'
import DOMPurify from 'dompurify'
import { sha256 } from 'js-sha256'

export const isRecord = (value: unknown): value is Record<string, unknown> => {
    return typeof value === 'object' && value !== null && !Array.isArray(value)
}

/**
 * Parses an unknown value into a finite number.
 *
 * If parsing fails (`NaN`) or yields a non-finite value (`Infinity`, `-Infinity`),
 * the provided fallback is returned instead.
 *
 * This is useful for Klipper/Moonraker config values that may be delivered as strings
 * (e.g. `"250"`, `"0.400"`) while callers require a safe `number`.
 *
 * @param value - Input value to parse.
 * @param fallback - Value returned when parsing does not produce a finite number.
 * @returns Parsed finite number, or `fallback`.
 *
 * @example
 * parseNumber('250', 0) // 250
 * parseNumber('0.400', 0) // 0.4
 * parseNumber('abc', 170) // 170
 */
export const parseNumber = (value: unknown, fallback: number): number => {
    const parsedValue = Number(value)

    return Number.isFinite(parsedValue) ? parsedValue : fallback
}

export const setDataDeep = (currentState: unknown, payload: unknown): void => {
    if (!isRecord(currentState) || !isRecord(payload)) return

    Object.keys(payload).forEach((key: string) => {
        const value = payload[key]
        const currentValue = currentState[key]

        if (isRecord(value) && isRecord(currentValue)) {
            setDataDeep(currentValue, value)
            return
        }

        Vue.set(currentState, key, value)
    })
}

export const caseInsensitiveSort = <T extends object>(values: T[], ...orderTypes: (keyof T)[]): T[] => {
    return values.sort((a, b) => {
        for (const orderType of orderTypes) {
            const valA: unknown = a[orderType]
            const valB: unknown = b[orderType]

            if (typeof valA !== 'string' || typeof valB !== 'string') continue

            const result = valA.localeCompare(valB, undefined, {
                numeric: true,
                sensitivity: 'base',
            })
            if (result !== 0) return result
        }
        return 0
    })
}

export const capitalize = (str: string): string => {
    return str.charAt(0).toUpperCase() + str.slice(1)
}

export const camelize = (str: string): string => {
    return str
        .replace(/_/g, ' ')
        .replace(/^\w|[A-Z]|\b\w/g, (word, index) => {
            return index === 0 ? word.toLowerCase() : word.toUpperCase()
        })
        .replace(/\s+/g, '')
}

export function formatConsoleMessage(message: string): string {
    // remove !! at error msg start
    message = message.replace(/^!! /g, '')
    // remove !! after \n new line
    message = message.replace(/\n!! /g, '\n')
    // remove // at command msg start
    message = message.replace(/^\/\/ /g, '')
    // remove // at \n new line
    message = message.replace(/\n\/\/ /g, '\n')
    // remove echo
    message = message.replace(/^echo:/g, '')
    // remove debug
    message = message.replace(/^debug:/g, '')
    // replace linebreaks with HTML <br>
    message = message.replace('\n// ', '<br>')
    message = message.replace(/\r\n|\r|\n/g, '<br>')
    // remove all dirty HTML code
    message = DOMPurify.sanitize(message)

    return message.trim()
}

export const convertName = (name: string): string => {
    let output = ''
    name = name.replace(/_/g, ' ')
    name.split(' ').forEach((split) => {
        output += ' ' + split.charAt(0).toUpperCase() + split.slice(1)
    })
    output = output.slice(1)

    return output
}

/**
 * Splits a filename into its name and its extension (including the dot), e.g. 'video.mp4' -> 'video' + '.mp4'.
 * Hidden files without an extension (e.g. '.gitignore') have no extension, the directories of a path stay in the name.
 */
export const splitExtension = (filename: string): { name: string; extension: string } => {
    const pos = filename.lastIndexOf('.')
    if (pos <= filename.lastIndexOf('/') + 1) return { name: filename, extension: '' }

    return { name: filename.slice(0, pos), extension: filename.slice(pos) }
}

export const formatFilesize = (fileSizeInBytes: number): string => {
    let i = -1
    const byteUnits = [' kB', ' MB', ' GB', ' TB', ' PB', ' EB', ' ZB', ' YB']
    do {
        fileSizeInBytes = fileSizeInBytes / 1024
        i++
    } while (fileSizeInBytes > 1024)

    return Math.max(fileSizeInBytes, 0.1).toFixed(1) + byteUnits[i]
}

export const formatFrequency = (frequency: number): string => {
    let i = -1
    const units = [' kHz', ' MHz', ' GHz']
    do {
        frequency = frequency / 1000
        i++
    } while (frequency > 1000)

    return Math.max(frequency, 0.1).toFixed() + units[i]
}

export const formatPrintTime = (totalSeconds: number, boolDays = true): string => {
    if (!totalSeconds) return '--'

    const output: string[] = []

    if (boolDays) {
        const days = Math.floor(totalSeconds / (3600 * 24))
        if (days) {
            totalSeconds %= 3600 * 24
            output.push(`${days}d`)
        }
    }

    const hours = Math.floor(totalSeconds / 3600)
    totalSeconds %= 3600
    if (hours) output.push(`${hours}h`)

    const minutes = Math.floor(totalSeconds / 60)
    if (minutes) output.push(`${minutes}m`)

    const seconds = totalSeconds % 60
    if (seconds) output.push(`${seconds.toFixed(0)}s`)

    return output.join(' ')
}

const MS_PER_DAY = 86_400_000

/**
 * Formats an ETA timestamp as clock time ('16:05', '04:05 PM'). Appends the number of days
 * if the ETA is not today ('01:00 +1'). Returns '--' if the ETA is not in the future.
 */
export const formatEta = (eta: number, hours12Format = false): string => {
    const now = new Date()
    const etaDate = new Date(eta)
    if (etaDate <= now) return '--'

    const hours = etaDate.getHours()
    const minutes = etaDate.getMinutes()

    let displayHour = hours
    let amPm = ''

    if (hours12Format) {
        amPm = hours >= 12 ? ' PM' : ' AM'
        displayHour = hours % 12 || 12
    }

    const output = `${String(displayHour).padStart(2, '0')}:${String(minutes).padStart(2, '0')}${amPm}`

    now.setHours(0, 0, 0, 0)
    etaDate.setHours(0, 0, 0, 0)
    const dayDiff = Math.round((etaDate.getTime() - now.getTime()) / MS_PER_DAY)

    if (dayDiff > 0) return `${output} +${dayDiff}`

    return output
}

export const sortFiles = <T extends FileStateFile>(items: T[] | null, sortBy: string[], sortDesc: boolean[]): T[] => {
    const sortBySingle = sortBy.length ? sortBy[0] : 'filename'
    const sortDescSingle = sortDesc[0]

    const reduceArrayToNumber = (value: unknown[]): number => {
        return value.reduce((sum: number, item: unknown) => sum + (typeof item === 'number' ? item : 0), 0)
    }

    if (items !== null) {
        // Sort by index
        items.sort((a: T, b: T) => {
            const valueA = (a as unknown as Record<string, unknown>)[sortBySingle]
            const valueB = (b as unknown as Record<string, unknown>)[sortBySingle]

            if (valueA === valueB) return 0
            if (valueA === null || valueA === undefined) return -1
            if (valueB === null || valueB === undefined) return 1

            if (typeof valueA === 'string' && typeof valueB === 'string') {
                return valueA.localeCompare(valueB, undefined, { sensitivity: 'base' })
            }

            if (Array.isArray(valueA) && Array.isArray(valueB)) {
                return reduceArrayToNumber(valueA) - reduceArrayToNumber(valueB)
            }

            if (valueA instanceof Date && valueB instanceof Date) {
                return valueA.getTime() - valueB.getTime()
            }

            if (typeof valueA === 'number' && typeof valueB === 'number') {
                return valueA - valueB
            }

            return String(valueA).localeCompare(String(valueB), undefined, { numeric: true, sensitivity: 'base' })
        })

        // Deal with descending order
        if (sortDescSingle) items.reverse()

        // Then make sure directories come first
        items.sort((a: T, b: T) => (a.isDirectory === b.isDirectory ? 0 : a.isDirectory ? -1 : 1))
    }

    return items ?? []
}

export function strLongestEqual(a: string, b: string): string {
    const l = Math.min(a?.length ?? Number.MAX_VALUE, b?.length ?? Number.MAX_VALUE)
    let i = 0
    while (i < l && (a.charCodeAt(i) ^ b.charCodeAt(i)) === 0) {
        i += 1
    }
    return a.substring(0, i)
}

export function getMacroParams(macro: { gcode: string }): PrinterStateMacroParams {
    const paramRegex =
        /{%?.*?params\.([A-Za-z_0-9]+)(?:\|(int|string|double))?(?:\|default\('?"?(.*?)"?'?\))?(?:\|(int|string))?.*?%?}/

    let params = paramRegex.exec(macro.gcode)
    let currentMatch = macro.gcode
    let ret: PrinterStateMacroParams = null
    while (params) {
        if (ret === null) {
            ret = {}
        }
        const name = params[1]
        const t: 'int' | 'string' | 'double' | null = (params[2] ?? params[4] ?? null) as
            'int' | 'string' | 'double' | null
        const def = params[3] ?? null
        ret[`${name}`] = {
            type: t,
            default: def,
        }
        currentMatch = currentMatch.replace(params[0], '')
        params = paramRegex.exec(currentMatch)
    }

    const paramInRegex = /{%?.*?if.*?'([A-Za-z_0-9]+)' (?:not )?in params.*?%?}/
    params = paramInRegex.exec(macro.gcode)
    currentMatch = macro.gcode

    while (params) {
        if (ret === null) {
            ret = {}
        }
        const name = params[1]
        if (!(`${name}` in ret)) {
            ret[`${name}`] = {
                type: null,
                default: null,
            }
        }
        currentMatch = currentMatch.replace(params[0], '')
        params = paramInRegex.exec(currentMatch)
    }

    return ret
}

export function windowBeforeUnloadFunction(e: BeforeUnloadEvent) {
    e.preventDefault()
    e.returnValue = ''
}

/** Downloads a URL with a temporary link. Popup blockers would block window.open after an await. */
export function downloadUrl(url: string, filename: string): void {
    const link = document.createElement('a')
    link.href = url
    link.download = filename
    // browsers ignore the download attribute for other hosts, so don't replace Mainsail there
    link.target = '_blank'

    document.body.appendChild(link)
    link.click()
    link.remove()
}

/**
 * @param container Parent of the temporary textarea, which is used if the Clipboard API is not available (HTTP).
 * Has to be inside the open dialog, because Vuetify moves the focus back into the dialog otherwise.
 */
export function copyToClipboard(text: string, container: Element = document.body) {
    if (navigator.clipboard) {
        navigator.clipboard.writeText(text)
        return
    }

    const textArea = document.createElement('textarea')

    textArea.value = text
    textArea.style.position = 'absolute'
    textArea.style.top = '0'
    textArea.style.left = '0'
    textArea.style.zIndex = '100000'
    textArea.style.opacity = '0'
    container.appendChild(textArea)
    textArea.focus()
    textArea.select()
    try {
        document.execCommand('copy')
    } catch (err) {
        console.error('Unable to copy to clipboard', err)
    }
    textArea.remove()
}

export function sortResolutions(a: string, b: string) {
    const aSplit = parseInt(a.split('x')[0])
    const bSplit = parseInt(b.split('x')[0])

    return aSplit - bSplit
}

export function escapePath(path: string): string {
    return path
        .split('/')
        .map((part) => encodeURIComponent(part))
        .join('/')
}

export const unitToSymbol = (unit: string): string => {
    return (
        {
            // Energy
            wh: mdiLightningBoltOutline,
            kwh: mdiLightningBoltOutline,
            mwh: mdiLightningBoltOutline,
            j: mdiLightningBoltOutline,
            // Power
            w: mdiFlash,
            // Electrical
            v: mdiFlash,
            a: mdiMeterElectricOutline,
            // Temperature
            '°c': mdiThermometer,
            c: mdiThermometer,
            '°f': mdiThermometer,
            f: mdiThermometer,
            '°': mdiThermometer,
            // Mass
            g: mdiScale,
        }[unit?.toLowerCase()] ?? mdiGauge
    )
}

export const convertPrintStatusIconColor = (status: string): string => {
    switch (status) {
        case 'in_progress':
            return 'blue accent-3' //'blue-grey darken-1'
        case 'completed':
            return 'green' //'green'
        case 'cancelled':
            return 'red'

        default:
            return 'orange'
    }
}

export const convertPrintStatusIcon = (status: string) => {
    switch (status) {
        case 'in_progress':
            return mdiProgressClock
        case 'completed':
            return mdiCheckboxMarkedCircleOutline
        case 'cancelled':
            return mdiCloseCircleOutline

        default:
            return mdiAlertOutline
    }
}

export function filamentTextColor(hexColor: string): string {
    const splits = /^#?([a-f\d]{2})([a-f\d]{2})([a-f\d]{2})(?:[a-f\d]{2})?$/i.exec(hexColor)

    if (splits === null || splits?.length < 3) return '#ffffff'

    const r = parseInt(splits[1], 16) * 0.2126
    const g = parseInt(splits[2], 16) * 0.7152
    const b = parseInt(splits[3], 16) * 0.0722
    const perceivedLightness = (r + g + b) / 255

    return perceivedLightness > 0.6 ? '#222' : '#fff'
}

export function toBoolean(val: unknown): boolean {
    if (typeof val === 'boolean') return val
    if (typeof val === 'number') return val !== 0
    if (typeof val === 'string') {
        const s = val.trim().toLowerCase()
        if (s === 'true' || s === '1' || s === 'yes' || s === 'y') return true
        if (s === 'false' || s === '0' || s === 'no' || s === 'n') return false
    }
    return Boolean(val)
}

export function filamentWeightFormat(weight: number): string {
    if (weight > 1000) return `${Math.round(weight / 10) / 100} kg`
    else if (weight > 100) return `${Math.round(weight)} g`

    return `${Math.round(weight * 10) / 10} g`
}

// This function is based on the Fluidd implementation
// https://github.com/fluidd-core/fluidd/blob/2425607e4eb507d4da84c18bfa77fecbc42f8a32/src/util/string-formatters.ts#L47
export function convertStringToArray(str: string, separator = ';'): string[] {
    if (!str) return []
    if (str.startsWith('["') && str.endsWith('"]')) {
        try {
            const arr = JSON.parse(str)
            if (Array.isArray(arr) && arr.every((item) => typeof item === 'string')) {
                return arr.map((s) => s.trim())
            }
        } catch {
            // Fallback to separator split
        }
    }

    return str.split(separator).map((s) => s.replace(/^"|"$/g, '').trim())
}

/**
 * Converts a hex color string to an RGB object.
 *
 * Supports multiple hex formats:
 * - 6-digit: `#FF5500` or `FF5500`
 * - 3-digit shorthand: `#F50` or `F50` (expanded to `FF5500`)
 * - 8-digit with alpha: `#FF5500AA` (alpha channel is ignored)
 *
 * @param hex - Hex color string with or without leading `#`
 * @returns Object with `r`, `g`, `b` properties (0-255 each), or `null` if the input is invalid
 *
 * @example
 * // Standard 6-digit hex
 * convertHexToRgb('#FF5500') // { r: 255, g: 85, b: 0 }
 * // Without hash prefix
 * convertHexToRgb('FF5500') // { r: 255, g: 85, b: 0 }
 *
 * @example
 * // 3-digit shorthand (expanded: F→FF, 5→55, 0→00)
 * convertHexToRgb('#F50') // { r: 255, g: 85, b: 0 }
 *
 * @example
 * // 8-digit with alpha (alpha is stripped)
 * convertHexToRgb('#FF5500AA') // { r: 255, g: 85, b: 0 }
 *
 * @example
 * // Invalid input returns null
 * convertHexToRgb('invalid') // null
 * convertHexToRgb('#GG0000') // null
 */
export function convertHexToRgb(hex: string): { r: number; g: number; b: number } | null {
    let cleaned = hex.replace(/^#/, '').toLowerCase()

    if (cleaned.length === 8) cleaned = cleaned.slice(0, 6)
    else if (cleaned.length === 3) {
        cleaned = cleaned
            .split('')
            .map((c) => c + c)
            .join('')
    }

    if (cleaned.length !== 6 || !/^[0-9a-f]{6}$/.test(cleaned)) {
        return null
    }

    return {
        r: parseInt(cleaned.slice(0, 2), 16),
        g: parseInt(cleaned.slice(2, 4), 16),
        b: parseInt(cleaned.slice(4, 6), 16),
    }
}

/**
 * Compares two hex colors and returns true if they match within the given tolerance.
 *
 * The comparison is performed on each RGB channel independently. Two colors are considered
 * matching if the absolute difference for each channel (R, G, B) is within the tolerance.
 *
 * @param color1 - First hex color string (e.g., '#FF5500', 'FF5500', '#F50', or 'F50')
 * @param color2 - Second hex color string (e.g., '#FF5500', 'FF5500', '#F50', or 'F50')
 * @param tolerance - Maximum allowed difference per RGB channel (0-255). Defaults to 0 (exact match)
 * @returns `true` if colors match within tolerance, `false` if they don't match or if either color is invalid
 *
 * @example
 * // Exact match
 * colorsMatch('#FF0000', '#FF0000') // true
 *
 * @example
 * // Match with tolerance
 * colorsMatch('#FF0000', '#FE0000', 1) // true (red differs by 1)
 * colorsMatch('#FF0000', '#FD0000', 1) // false (red differs by 2)
 *
 * @example
 * // Shorthand hex support
 * colorsMatch('#F00', '#FF0000') // true
 *
 * @example
 * // Invalid color returns false
 * colorsMatch('#FF0000', 'invalid') // false
 */
export function colorsMatch(color1: string, color2: string, tolerance = 0): boolean {
    const rgb1 = convertHexToRgb(color1)
    const rgb2 = convertHexToRgb(color2)

    if (rgb1 === null || rgb2 === null) return false

    return (
        Math.abs(rgb1.r - rgb2.r) <= tolerance &&
        Math.abs(rgb1.g - rgb2.g) <= tolerance &&
        Math.abs(rgb1.b - rgb2.b) <= tolerance
    )
}

/**
 * Deletes a nested property from an object using a dot-separated path.
 *
 * The object is mutated in place. If any part of the path does not exist,
 * the function returns without making changes.
 *
 * @param obj - The object to modify.
 * @param path - Dot-separated path to the property to delete (e.g. "a.b.c").
 */
export const deletePath = (obj: Record<string, unknown>, path: string): void => {
    const parts = path.split('.')
    const last = parts.pop()
    if (!last) return

    let current: unknown = obj
    for (const part of parts) {
        if (!isRecord(current) || !(part in current)) return
        current = current[part]
    }

    if (isRecord(current)) delete current[last]
}

export type ColorPickerValue = string | VColorPickerColor

/**
 * Extracts a plain 7-character hex color string (`#RRGGBB`) from a Vuetify
 * color-picker value, which may be either a string or an object with a `hex`
 * property.  Any alpha portion (8-digit hex) is stripped.
 *
 * @param color - Value emitted by Vuetify's `v-color-picker` `update:color` event.
 * @returns 7-character hex color string (e.g. `#FF5500`).
 *
 * @example
 * clearColorObject('#FF5500FF') // '#FF5500'
 * clearColorObject({ hex: '#FF5500FF' }) // '#FF5500'
 * clearColorObject('#F00') // '#F00'
 */
export function clearColorObject(color: ColorPickerValue): string {
    const colorValue = typeof color === 'object' && 'hex' in color ? color.hex : color
    if (colorValue.length > 7) return colorValue.slice(0, 7)

    return colorValue
}

/**
 * Generates a timestamp string in the format `YYYYMMDD-HHMMSS`.
 *
 * @param date - Optional date object. Defaults to current date/time.
 * @returns Formatted timestamp string (e.g., `20260130-070253`)
 *
 * @example
 * generateTimestamp() // '20260130-070253' (current time)
 * generateTimestamp(new Date('2025-12-25T10:30:00')) // '20251225-103000'
 */
export function generateTimestamp(date: Date = new Date()): string {
    const pad = (n: number) => n.toString().padStart(2, '0')
    const dateString = `${date.getFullYear()}${pad(date.getMonth() + 1)}${pad(date.getDate())}`
    const timeString = `${pad(date.getHours())}${pad(date.getMinutes())}${pad(date.getSeconds())}`

    return `${dateString}-${timeString}`
}

/**
 * Returns the filament colors of a G-code file, preferring `extruder_colors` over `filament_colors`.
 *
 * Moonraker extracts both arrays from the slicer config block (`extruder_colour` / `filament_colour`),
 * but their meaning differs between slicers:
 * - PrusaSlicer (and forks): `extruder_colour` is the per-slot color the user selected in the project,
 *   `filament_colour` is only the default color of the filament preset. `extruder_colour` is the correct one.
 * - OrcaSlicer: writes `extruder_colour` with the value of `filament_colour`, so both are identical.
 * - BambuStudio (and older OrcaSlicer versions): `extruder_colour` is missing or empty,
 *   `filament_colour` is the only source.
 *
 * @param file - The G-code file object containing `filament_colors` and/or `extruder_colors`.
 * @returns Array of color strings (hex format, e.g. `#FF3232`), one per tool/slot. Empty if none are available.
 */
export function getFileFilamentColors(file: FileStateGcodefile): string[] {
    const extruder = file.extruder_colors ?? []
    if (extruder.length) return extruder

    return file.filament_colors ?? []
}

/**
 * Toggles an item in an array (adds if missing, removes if present).
 * Returns a new array without mutating the original.
 *
 * @param array - The source array
 * @param item - The item to toggle
 * @returns A new array with the item added or removed
 *
 * @example
 * toggleArrayItem([1, 2, 3], 2) // [1, 3]
 * toggleArrayItem([1, 2, 3], 4) // [1, 2, 3, 4]
 */
export function toggleArrayItem<T>(array: T[], item: T): T[] {
    const result = [...array]
    const index = result.indexOf(item)

    if (index === -1) result.push(item)
    else result.splice(index, 1)

    return result
}

/**
 * Computes an SHA-256 hash of the given editor content, normalizing line endings to Unix-style (`\n`).
 *
 * Because the used editor converts all Windows-Style line endings with unix ones on load,
 * the hash is computed with the source always having unix-style line endings.
 * https://github.com/codemirror/CodeMirror/issues/3395
 */
export function hashEditorContent(content: string): string {
    return sha256(content.replace(/(?:\r\n|\r|\n)/g, '\n'))
}
