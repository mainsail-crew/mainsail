import type {
    UpdateManagerCommit,
    UpdateManagerGitRepoStatus,
    UpdateManagerNetStatus,
    UpdateManagerPythonStatus,
    UpdateManagerResponseNotification,
    UpdateManagerStatus,
    UpdateManagerSystemStatus,
} from '@/types/moonraker/UpdateManagerRPC'

export interface ServerUpdateManagerState extends Omit<UpdateManagerStatus, 'version_info'> {
    /** All software updaters, without the system updater */
    software: ServerUpdateManagerStateSoftware[]
    /** null if system updates are disabled */
    system: ServerUpdateManagerStateSystem | null
    updateResponse: ServerUpdateManagerStateUpdateResponse
}

export interface ServerUpdateManagerStateCommit extends Omit<UpdateManagerCommit, 'date'> {
    /** The date of the commit in unix time (unit: seconds) */
    date: number
}

export interface ServerUpdateManagerStateGitRepo extends Omit<UpdateManagerGitRepoStatus, 'commits_behind'> {
    commits_behind: ServerUpdateManagerStateCommit[]
}

/** A software updater, narrow it by `configured_type` to access the type specific fields */
export type ServerUpdateManagerStateSoftware =
    ServerUpdateManagerStateGitRepo | UpdateManagerNetStatus | UpdateManagerPythonStatus

export type ServerUpdateManagerStateSystem = Pick<UpdateManagerSystemStatus, 'package_count' | 'package_list'>

export interface ServerUpdateManagerStateUpdateResponse extends Pick<
    UpdateManagerResponseNotification,
    'application' | 'complete'
> {
    messages: ServerUpdateManagerStateMessage[]
}

export interface ServerUpdateManagerStateMessage {
    /** Number of the update that sent the message, because the log can contain more than one update */
    run: number
    date: Date
    message: string
}

export interface ServerUpdateManagerStateGroupedCommits {
    date: Date
    commits: ServerUpdateManagerStateCommit[]
}
