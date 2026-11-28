import type { ServerUpdateManagerStateGitRepo } from '@/store/server/updateManager/types'
import type {
    UpdateManagerCommit,
    UpdateManagerGitRepoStatus,
    UpdateManagerNetStatus,
    UpdateManagerPythonStatus,
    UpdateManagerStatus,
    UpdateManagerSystemStatus,
} from '@/types/moonraker/UpdateManagerRPC'

const baseStatus = (name: string) => ({
    name,
    channel_invalid: false,
    debug_enabled: false,
    is_valid: true,
    info_tags: [],
    owner: 'owner',
    repo_name: name,
    version: 'v1.0.0',
    remote_version: 'v1.0.0',
    rollback_version: 'v0.9.0',
    warnings: [],
})

export const commit = (sha: string, date = '1700000000'): UpdateManagerCommit => ({
    sha,
    author: 'Author',
    date,
    subject: `Subject ${sha}`,
    message: '',
    tag: null,
})

export const gitRepoStatus = (
    name: string,
    overrides: Partial<UpdateManagerGitRepoStatus> = {}
): UpdateManagerGitRepoStatus => ({
    ...baseStatus(name),
    configured_type: 'git_repo',
    channel: 'dev',
    detected_type: 'git_repo',
    repo_detected: true,
    remote_alias: 'origin',
    remote_url: `https://github.com/owner/${name}.git`,
    recovery_url: `https://github.com/owner/${name}.git`,
    branch: 'master',
    full_version_string: 'v1.0.0-0-gabcdef',
    current_hash: 'abcdef',
    remote_hash: 'abcdef',
    is_dirty: false,
    corrupt: false,
    pristine: true,
    detached: false,
    git_messages: [],
    anomalies: [],
    commits_behind: [],
    commits_behind_count: 0,
    ...overrides,
})

export const netStatus = (name: string, overrides: Partial<UpdateManagerNetStatus> = {}): UpdateManagerNetStatus => ({
    ...baseStatus(name),
    configured_type: 'web',
    channel: 'stable',
    last_error: '',
    anomalies: [],
    ...overrides,
})

export const pythonStatus = (name: string): UpdateManagerPythonStatus => ({
    ...baseStatus(name),
    configured_type: 'python',
    channel: 'stable',
    detected_type: 'python_package',
    branch: null,
    full_version_string: 'v1.0.0',
    current_hash: 'not-specified',
    remote_hash: 'not-specified',
    is_dirty: false,
    pristine: true,
    changelog_url: '',
})

export const systemStatus = (packages: string[] = ['libc', 'curl']): UpdateManagerSystemStatus => ({
    name: 'system',
    configured_type: 'system',
    package_count: packages.length,
    package_list: packages,
})

export const updateStatus = (overrides: Partial<UpdateManagerStatus> = {}): UpdateManagerStatus => ({
    busy: false,
    github_rate_limit: 60,
    github_requests_remaining: 57,
    github_limit_reset_time: 1615836932,
    version_info: {
        system: systemStatus(),
        moonraker: gitRepoStatus('moonraker'),
        mainsail: netStatus('mainsail'),
    },
    ...overrides,
})

/** A converted git repo like it is stored in the state */
export const gitRepo = (
    name: string,
    overrides: Partial<ServerUpdateManagerStateGitRepo> = {}
): ServerUpdateManagerStateGitRepo => ({
    ...gitRepoStatus(name),
    commits_behind: [],
    ...overrides,
})
