import semver from 'semver'
import type {
    ServerUpdateManagerStateCommit,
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
