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

export const getDefaultSystem = (): ServerUpdateManagerStateSystem => ({
    package_count: 0,
    package_list: [],
})

export const convertCommit = (commit: UpdateManagerCommit): ServerUpdateManagerStateCommit => ({
    ...commit,
    date: parseInt(commit.date),
})

export const convertSoftware = (status: UpdateManagerSoftwareStatus): ServerUpdateManagerStateSoftware => {
    if (status.configured_type !== 'git_repo') return status

    return { ...status, commits_behind: status.commits_behind.map(convertCommit) }
}

/** Splits the version info into the software updaters and the system updater */
export const convertVersionInfo = (
    versionInfo: UpdateManagerStatus['version_info']
): { software: ServerUpdateManagerStateSoftware[]; system: ServerUpdateManagerStateSystem } => {
    const software: ServerUpdateManagerStateSoftware[] = []
    let system = getDefaultSystem()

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
