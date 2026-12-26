import semver from 'semver'
import type {
    ServerUpdateManagerStateCommit,
    ServerUpdateManagerStateMessage,
    ServerUpdateManagerStateSoftware,
    ServerUpdateManagerStateSystem,
} from '@/store/server/updateManager/types'
import type {
    UpdateManagerCommit,
    UpdateManagerSoftwareStatus,
    UpdateManagerSoftwareType,
    UpdateManagerStatus,
    UpdateManagerSystemStatus,
} from '@/types/moonraker/UpdateManagerRPC'

/*
 * Logging
 */

const LOG_PREFIX = '[Server][UpdateManager]'
export const logDebug = (...args: unknown[]) => window.console.debug(LOG_PREFIX, ...args)
export const logError = (...args: unknown[]) => window.console.error(LOG_PREFIX, ...args)

/*
 * Status
 */

const SYSTEM_UPDATER = 'system'
const SOFTWARE_TYPES: UpdateManagerSoftwareType[] = ['git_repo', 'web', 'zip', 'executable', 'python']

type VersionInfoStatus = UpdateManagerStatus['version_info'][string]

/** Returns false for undetected Klipper/Moonraker installations and unknown types of newer Moonraker versions */
const isSoftwareStatus = (status: VersionInfoStatus): status is UpdateManagerSoftwareStatus =>
    SOFTWARE_TYPES.includes(status.configured_type as UpdateManagerSoftwareType)

export const convertCommit = (commit: UpdateManagerCommit): ServerUpdateManagerStateCommit => ({
    ...commit,
    date: parseInt(commit.date),
})

export const convertSoftware = (status: UpdateManagerSoftwareStatus): ServerUpdateManagerStateSoftware => {
    // Moonraker versions below the minimum version don't report these fields, but the update panel
    // has to work with them, because it is the way to update Moonraker
    const software = {
        ...status,
        info_tags: status.info_tags ?? [],
        is_valid: status.is_valid ?? true,
        repo_name: status.repo_name ?? status.name,
        warnings: status.warnings ?? [],
    }
    if (software.configured_type !== 'git_repo') return software

    return { ...software, commits_behind: software.commits_behind.map(convertCommit) }
}

/** Splits the version info into the software updaters and the system updater */
export const convertVersionInfo = (
    versionInfo: UpdateManagerStatus['version_info']
): { software: ServerUpdateManagerStateSoftware[]; system: ServerUpdateManagerStateSystem | null } => {
    const software: ServerUpdateManagerStateSoftware[] = []
    let system: ServerUpdateManagerStateSystem | null = null

    for (const [name, status] of Object.entries(versionInfo)) {
        // older Moonraker versions don't report a name or type for the system updater
        if (name === SYSTEM_UPDATER) {
            const { package_count, package_list } = status as UpdateManagerSystemStatus
            system = { package_count, package_list }
            continue
        }

        if (!isSoftwareStatus(status)) continue

        software.push(convertSoftware({ ...status, name }))
    }

    return { software, system }
}

/*
 * Updates
 */

/** Returns true if both versions are valid (loose) semver versions and the remote version is newer */
export const isNewerVersion = (version: string, remoteVersion: string): boolean => {
    const options = { loose: true }
    if (!semver.valid(version, options) || !semver.valid(remoteVersion, options)) return false

    return semver.gt(remoteVersion, version, options)
}

/** Git repos have an update if they are behind the remote, all other updaters compare their release versions */
export const hasUpdate = (software: ServerUpdateManagerStateSoftware): boolean => {
    if (software.configured_type === 'git_repo') return software.commits_behind.length > 0

    return isNewerVersion(software.version, software.remote_version)
}

/*
 * Update log
 */

/** Matches e.g. `Install...5%`, `Download...7%, Remaining: 134 MiB` and `Downloading foo: 1 KiB / 2 KiB [50%]` */
const PROGRESS_REGEX = /^(.+?)(?:\.{3}|:)\s*\[?\d(?:.*\d)?%(?!\w)/
const PROGRESS_DONE_REGEX = /\b100%/
/** Matches the details of a system update, e.g. `Preparing: libc6 (2.41-12)` and `GET: http://deb.debian.org/debian` */
const PACKAGE_REGEX = /^(?:GET: .+|[A-Z][a-z]+: \S+ \(.*\))$/

/** Returns the name of the progress (e.g. `Install`) or null if the message doesn't report a progress */
const getProgressName = (message: string): string | null => message.match(PROGRESS_REGEX)?.[1] ?? null

const isRunningProgress = (message: string): boolean =>
    getProgressName(message) !== null && !PROGRESS_DONE_REGEX.test(message)

/**
 * Git overwrites its progress with carriage returns, but Moonraker only splits the output at line feeds. So one
 * message contains all steps of the progress. Like in a terminal, only the last step of each line is kept.
 */
const applyCarriageReturns = (message: string): string =>
    message
        .split(/\r?\n/)
        .map((line) => {
            const steps = line.split('\r').filter((step) => step.trim() !== '')
            return steps.pop()?.trimEnd() ?? ''
        })
        .join('\n')

/**
 * Appends a message to the update log. Like in a terminal, a progress message replaces the previous one of the
 * same progress, even if there are other messages in between. Package messages are added above a running progress,
 * so it stays in the last line. Messages of other applications are never replaced or moved, because the log can contain
 * more than one update.
 */
export const appendMessage = (
    messages: ServerUpdateManagerStateMessage[],
    { application, date, message }: ServerUpdateManagerStateMessage
): ServerUpdateManagerStateMessage[] => {
    const entry = { application, date, message: applyCarriageReturns(message) }
    const last = messages[messages.length - 1]
    if (last?.application === application && isRunningProgress(last.message) && PACKAGE_REGEX.test(entry.message))
        return [...messages.slice(0, -1), entry, last]

    const name = getProgressName(entry.message)
    if (name === null) return [...messages, entry]

    const previous = messages
        .filter((message) => message.application === application && getProgressName(message.message) === name)
        .pop()
    if (!previous) return [...messages, entry]

    // finished progress has to stay, e.g. of the previous repo in a full update, unless it is directly repeated
    const isRepeated = previous === last && PROGRESS_DONE_REGEX.test(entry.message)
    if (PROGRESS_DONE_REGEX.test(previous.message) && !isRepeated) return [...messages, entry]

    return [...messages.filter((message) => message !== previous), entry]
}
