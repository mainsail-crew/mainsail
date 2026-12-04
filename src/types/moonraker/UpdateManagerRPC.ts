/**
 * Update Manager RPC Interface
 *
 * The endpoints are available when the `[update_manager]` component is configured in moonraker.conf.
 * They manage updates for Moonraker, Klipper, OS packages and additional software added through the configuration.
 *
 * Note: `machine.update.upgrade` was added in Moonraker v0.9.3-24 (API version 1.5.0), which is newer than
 * the minimum Moonraker version supported by Mainsail. The deprecated endpoints are kept for this reason.
 *
 * @see https://moonraker.readthedocs.io/en/latest/external_api/update_manager/
 */
export interface UpdateManagerRPC {
    /**
     * Get update status.
     * Returns the update status of all registered software.
     */
    'machine.update.status': (params?: {
        /**
         * DEPRECATED: use `machine.update.refresh` instead.
         * When true an attempt is made to refresh all updaters (default: false).
         * The refresh is skipped silently if an update or print is in progress, the update manager
         * isn't initialized yet or a refresh was performed within the last 60 seconds.
         */
        refresh?: boolean
    }) => Promise<UpdateManagerStatus>

    /**
     * Refresh update status.
     * Refreshes the internal update state of the requested software. This is CPU intensive and may take
     * some time, so it should only be called on user request.
     * Fails with a 503 error if an update or print is in progress or the update manager isn't initialized yet.
     */
    'machine.update.refresh': (params?: {
        /** The name of the software to refresh. If omitted all registered software will be refreshed */
        name?: string
    }) => Promise<UpdateManagerStatus>

    /**
     * Perform an upgrade.
     * Upgrades to the most recent release of the requested software. Fails if a print is in progress.
     * The progress is reported via the notify_update_response notification.
     *
     * Note: Only available since Moonraker API version 1.5.0.
     */
    'machine.update.upgrade': (params?: {
        /** The name of the software to upgrade. If omitted all registered software will be upgraded */
        name?: string
    }) => Promise<'ok'>

    /**
     * Recover a corrupt repo.
     * Attempts to recover a git repo that is dirty, broken or corrupt. Only available for `git_repo` updaters.
     */
    'machine.update.recover': (params: {
        /** The name of the software to recover (required) */
        name: string
        /**
         * The recovery mode (default: false).
         * - `false`: run `git reset`, works for dirty repos, but doesn't fix corrupt repos
         * - `true`: remove the repo and clone it again
         */
        hard?: boolean
        /**
         * Update the dependencies after the recovery (default: false).
         * Not documented, but accepted by Moonraker.
         */
        update_deps?: boolean
    }) => Promise<'ok'>

    /**
     * Rollback to the previous version.
     * Fails if a print is in progress or the updater doesn't support rollbacks.
     */
    'machine.update.rollback': (params: {
        /** The name of the software to roll back (required) */
        name: string
    }) => Promise<'ok'>

    /**
     * Perform a full update.
     * Updates all registered software in the order: system, configured software, Klipper, Moonraker.
     *
     * @deprecated since Moonraker API version 1.5.0, superseded by `machine.update.upgrade`
     */
    'machine.update.full': () => Promise<'ok'>

    /**
     * Update Moonraker.
     * Upgrades to the latest version of Moonraker and restarts the service. Fails if a print is in progress.
     *
     * @deprecated since Moonraker API version 1.5.0, superseded by `machine.update.upgrade`
     */
    'machine.update.moonraker': () => Promise<'ok'>

    /**
     * Update Klipper.
     * Upgrades to the latest version of Klipper and restarts the service. Fails if a print is in progress.
     *
     * @deprecated since Moonraker API version 1.5.0, superseded by `machine.update.upgrade`
     */
    'machine.update.klipper': () => Promise<'ok'>

    /**
     * Update client.
     * Updates to the most recent release of the requested software. Fails if a print is in progress.
     *
     * @deprecated since Moonraker API version 1.5.0, superseded by `machine.update.upgrade`
     */
    'machine.update.client': (params?: {
        /** The name of the software to upgrade. If omitted all registered software will be upgraded */
        name?: string
    }) => Promise<'ok'>

    /**
     * Update system packages.
     * Upgrades the system packages. Fails if a print is in progress.
     *
     * @deprecated since Moonraker API version 1.5.0, superseded by `machine.update.upgrade`
     */
    'machine.update.system': () => Promise<'ok'>
}

/**
 * Update Channel
 *
 * - `stable`: update to the latest stable release
 * - `beta`: update to the latest release, including pre-releases
 * - `dev`: update to the latest commit (only `git_repo` and `python` updaters)
 */
export type UpdateManagerChannel = 'stable' | 'beta' | 'dev'

/**
 * Configured Software Type
 *
 * - `git_repo`: distributed through a git repo
 * - `web`: web application, updates are GitHub releases packaged in a zip file
 * - `zip`: local application, updates are GitHub releases packaged in a zip file
 * - `executable`: local executable, updates are GitHub releases.
 *   Not documented, but supported by Moonraker.
 * - `python`: Python application installed in its own virtualenv, updates are deployed with pip
 */
export type UpdateManagerSoftwareType = 'git_repo' | 'web' | 'zip' | 'executable' | 'python'

/** Fields reported by all software updaters */
export interface UpdateManagerSoftwareStatusBase {
    /** The name of the software */
    name: string
    /** The configured type of the updater */
    configured_type: UpdateManagerSoftwareType
    /** The configured update channel */
    channel: UpdateManagerChannel
    /**
     * True if the configured channel isn't supported by the type.
     * Moonraker falls back to the default channel of the type in this case.
     */
    channel_invalid: boolean
    /** True when Moonraker's debug features are enabled */
    debug_enabled: boolean
    /** True when the updater has completed initialization and all validity checks passed */
    is_valid: boolean
    /**
     * Custom tags added to the updater's configuration in moonraker.conf (e.g. `desc=My Plugin`).
     *
     * Note: The docs describe this field as an object, but Moonraker reports an array of strings.
     */
    info_tags: string[]
    /** The owner of the GitHub repo. `?` if it could not be detected */
    owner: string
    /** The name of the GitHub repo. `?` if it could not be detected */
    repo_name: string
    /** The current detected version */
    version: string
    /** The latest version available on the remote */
    remote_version: string
    /** The version prior to the last update. Used for a rollback request */
    rollback_version: string
    /** Warnings detected during initialization. If a warning is present, updates are disabled */
    warnings: string[]
}

/**
 * Commit Info
 *
 * A commit available for update in a `git_repo` updater.
 */
export interface UpdateManagerCommit {
    /** The commit hash */
    sha: string
    /** The author of the commit */
    author: string
    /** The date of the commit in unix time. It is extracted from the git log as a string */
    date: string
    /** The title of the commit */
    subject: string
    /** The body of the commit */
    message: string
    /** The name of the associated tag, null if the commit has no tag */
    tag: string | null
}

/** Git Repo Status (configured type `git_repo`) */
export interface UpdateManagerGitRepoStatus extends UpdateManagerSoftwareStatusBase {
    configured_type: 'git_repo'
    /** DEPRECATED: always `git_repo` */
    detected_type: 'git_repo'
    /**
     * True if Moonraker successfully identified the configured path as a git repo.
     * Only reported since Moonraker v0.10.0-23, which is newer than the minimum version supported by Mainsail.
     */
    repo_detected?: boolean
    /** The git alias of the remote, e.g. `origin` */
    remote_alias: string
    /** Full URL of the git remote matching the remote alias */
    remote_url: string
    /** The `origin` remote URL, used for a hard recovery */
    recovery_url: string
    /** The name of the current git branch */
    branch: string
    /** The complete version string reported by `git describe` */
    full_version_string: string
    /** The commit hash the local repo is currently on */
    current_hash: string
    /** The latest available commit hash on the remote */
    remote_hash: string
    /** True if one or more files in the repo have been modified */
    is_dirty: boolean
    /** True if the repo is corrupt and needs to be recovered */
    corrupt: boolean
    /** True when the repo is clean and no untracked files exist */
    pristine: boolean
    /** True when the HEAD of the repo is detached */
    detached: boolean
    /** Output of failed git commands during initialization or an update */
    git_messages: string[]
    /** Unexpected conditions found during initialization. Updates may proceed when anomalies are detected */
    anomalies: string[]
    /**
     * Upstream commits available for update. Limited to 30 untagged commits,
     * tagged commits within 100 commits behind are included.
     */
    commits_behind: UpdateManagerCommit[]
    /** The total number of commits behind, may be greater than the length of `commits_behind` */
    commits_behind_count: number
}

/** Net Hosted Status (configured type `web`, `zip` or `executable`) */
export interface UpdateManagerNetStatus extends UpdateManagerSoftwareStatusBase {
    configured_type: 'web' | 'zip' | 'executable'
    /** The channel is limited to `stable` and `beta` */
    channel: Exclude<UpdateManagerChannel, 'dev'>
    /** The last error after initialization or an update. Empty if no error was detected */
    last_error: string
    /** Unexpected conditions found during initialization. Updates may proceed when anomalies are detected */
    anomalies: string[]
}

/**
 * Python Package Status (configured type `python`)
 *
 * Note: The docs list an `anomalies` field, but Moonraker doesn't report it for python updaters.
 */
export interface UpdateManagerPythonStatus extends UpdateManagerSoftwareStatusBase {
    configured_type: 'python'
    /** Not documented, always `python_package` */
    detected_type: 'python_package'
    /** The branch on the GitHub remote to build `dev` updates from. null if no primary branch is configured */
    branch: string | null
    /** The complete version string extracted from the package metadata */
    full_version_string: string
    /** The hash of the commit of the current version. `not-specified` if not provided in the metadata */
    current_hash: string
    /** The hash of the latest update. `update-available` if not provided by the remote and an update is available */
    remote_hash: string
    /** True if the repo was modified when the package was built */
    is_dirty: boolean
    /** Not documented, true if the repo was not modified when the package was built */
    pristine: boolean
    /** A URL to the changelog. Empty if no changelog URL was detected */
    changelog_url: string
}

/** Status of a software updater, the type is determined by `configured_type` */
export type UpdateManagerSoftwareStatus =
    UpdateManagerGitRepoStatus | UpdateManagerNetStatus | UpdateManagerPythonStatus

/**
 * System Update Status, only available when system updates are enabled.
 * It is always reported with the key `system` in `version_info`.
 */
export interface UpdateManagerSystemStatus {
    /**
     * Always `system`.
     * Only reported since Moonraker v0.9.3-21, which is newer than the minimum version supported by Mainsail.
     */
    name?: 'system'
    /**
     * Always `system`.
     * Only reported since Moonraker v0.9.3-21, which is newer than the minimum version supported by Mainsail.
     */
    configured_type?: 'system'
    /** The number of system packages that can be updated */
    package_count: number
    /** The names of the system packages that can be updated */
    package_list: string[]
}

/**
 * Status of Klipper or Moonraker if no valid installation was detected.
 *
 * Note: Not documented, Moonraker reports an empty object in this case.
 */
export interface UpdateManagerUndetectedStatus {
    configured_type?: undefined
}

/** Update status of all registered software */
export interface UpdateManagerStatus {
    /** True if an update is in progress */
    busy: boolean
    /** The maximum number of GitHub API requests per hour. null until the first GitHub request */
    github_rate_limit: number | null
    /** The number of GitHub API requests remaining until the reset time. null until the first GitHub request */
    github_requests_remaining: number | null
    /** The time when the rate limit resets in unix time. null until the first GitHub request */
    github_limit_reset_time: number | null
    /** The status of each updater, the keys match the updater names */
    version_info: Record<
        string,
        UpdateManagerSoftwareStatus | UpdateManagerSystemStatus | UpdateManagerUndetectedStatus
    >
}

/**
 * Payload of the notify_update_response notification.
 * Emitted while the update manager is updating one or more software items.
 * @see https://moonraker.readthedocs.io/en/latest/external_api/jsonrpc_notifications/#update-manager-response
 */
export interface UpdateManagerResponseNotification {
    /**
     * The name of the software currently updating.
     *
     * Note: Not documented, but it is `full` for a full update, `recover_<name>` for a recovery
     * and `rollback_<name>` for a rollback.
     */
    application: string
    /** A unique ID associated with the current update */
    proc_id: number
    /** A message with status information about the current update */
    message: string
    /** True if the update has finished and this is the last notification for it */
    complete: boolean
}

/**
 * Payload of the notify_update_refreshed notification.
 * Emitted after the update manager has refreshed the update state of the registered software.
 * @see https://moonraker.readthedocs.io/en/latest/external_api/jsonrpc_notifications/#update-manager-refreshed
 */
export type UpdateManagerRefreshedNotification = UpdateManagerStatus
