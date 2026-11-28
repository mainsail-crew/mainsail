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

type UnionKeys<T> = T extends unknown ? keyof T : never
type UnionValue<T, K extends PropertyKey> = T extends unknown ? (K extends keyof T ? T[K] : never) : never

/**
 * Flattens a union, so the fields of all members can be read without narrowing.
 * Fields that only exist in some members become optional.
 */
type Flatten<T> = Pick<T, keyof T> & { [K in Exclude<UnionKeys<T>, keyof T>]?: UnionValue<T, K> }

/** A software updater of any configured type */
export type ServerUpdateManagerStateSoftware = Flatten<
    ServerUpdateManagerStateGitRepo | UpdateManagerNetStatus | UpdateManagerPythonStatus
>

export type ServerUpdateManagerStateSystem = Pick<UpdateManagerSystemStatus, 'package_count' | 'package_list'>

export interface ServerUpdateManagerStateUpdateResponse extends Pick<
    UpdateManagerResponseNotification,
    'application' | 'complete'
> {
    messages: ServerUpdateManagerStateMessage[]
}

export interface ServerUpdateManagerStateMessage {
    date: Date
    message: string
}

export interface ServerUpdateManagerStateGroupedCommits {
    date: Date
    commits: ServerUpdateManagerStateCommit[]
}

export interface ServerUpdateManagerStateGuiList {
    name: string
    /** `git` for `git_repo` updaters (with commits), `web` for all release based updaters */
    type: 'git' | 'web'
    data: ServerUpdateManagerStateSoftware
}
