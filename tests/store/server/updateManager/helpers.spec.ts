import { describe, expect, it } from 'vitest'
import {
    convertCommit,
    convertSoftware,
    convertVersionInfo,
    hasUpdate,
    isNewerVersion,
} from '@/store/server/updateManager/helpers'
import type { ServerUpdateManagerStateGitRepo } from '@/store/server/updateManager/types'
import type { UpdateManagerSoftwareStatus, UpdateManagerStatus } from '@/types/moonraker/UpdateManagerRPC'
import { commit, gitRepo, gitRepoStatus, netStatus, pythonStatus, systemStatus } from './fixtures'

/** Removes fields from a status, like older Moonraker versions report it */
const withoutFields = (status: UpdateManagerSoftwareStatus, fields: string[]): UpdateManagerSoftwareStatus =>
    Object.fromEntries(
        Object.entries(status).filter(([key]) => !fields.includes(key))
    ) as unknown as UpdateManagerSoftwareStatus

describe('server/updateManager/helpers', () => {
    it('converts the commit date from a string to a number', () => {
        expect(convertCommit(commit('a', '1644534721'))).toEqual({ ...commit('a'), date: 1644534721 })
    })

    it('converts the commits of git repos and keeps other updaters as they are', () => {
        const git = gitRepoStatus('klipper', { commits_behind: [commit('a', '100'), commit('b', '200')] })
        const web = netStatus('mainsail')

        const converted = convertSoftware(git) as ServerUpdateManagerStateGitRepo
        expect(converted.commits_behind.map((c) => c.date)).toEqual([100, 200])
        expect(convertSoftware(web)).toEqual(web)
    })

    it('adds the fields that Moonraker versions below the minimum version do not report', () => {
        const legacyWeb = withoutFields(netStatus('mainsail'), ['info_tags', 'is_valid', 'repo_name', 'warnings'])
        const legacyGit = withoutFields(gitRepoStatus('klipper', { repo_name: 'klipper3d' }), ['warnings'])

        expect(convertSoftware(legacyWeb)).toMatchObject({
            info_tags: [],
            is_valid: true,
            repo_name: 'mainsail',
            warnings: [],
        })
        expect(convertSoftware(legacyGit)).toMatchObject({
            repo_name: 'klipper3d',
            warnings: [],
        })
    })

    it('keeps the reported values of the fields with a fallback', () => {
        const web = netStatus('mainsail', {
            info_tags: ['desc=Mainsail'],
            is_valid: false,
            repo_name: 'mainsail-crew',
            warnings: ['Invalid install'],
        })

        expect(convertSoftware(web)).toEqual(web)
    })

    it('splits the version info into software and system updaters', () => {
        const { software, system } = convertVersionInfo({
            system: systemStatus(['libc']),
            klipper: gitRepoStatus('klipper'),
            mainsail: netStatus('mainsail'),
            moonraker: pythonStatus('moonraker'),
        })

        expect(software.map((entry) => entry.name)).toEqual(['klipper', 'mainsail', 'moonraker'])
        expect(system).toEqual({ package_count: 1, package_list: ['libc'] })
    })

    it('detects the system updater of older Moonraker versions without name and type', () => {
        const { system } = convertVersionInfo({ system: { package_count: 2, package_list: ['libc', 'curl'] } })

        expect(system).toEqual({ package_count: 2, package_list: ['libc', 'curl'] })
    })

    it('returns no system updater if system updates are disabled', () => {
        expect(convertVersionInfo({ klipper: gitRepoStatus('klipper') }).system).toBeNull()
    })

    it('skips undetected installations and unknown types', () => {
        const unknown = { ...netStatus('future'), configured_type: 'future' } as unknown as UpdateManagerSoftwareStatus
        const versionInfo: UpdateManagerStatus['version_info'] = { klipper: {}, future: unknown }

        expect(convertVersionInfo(versionInfo).software).toEqual([])
    })

    it('uses the version info key as name', () => {
        const { software } = convertVersionInfo({ client: netStatus('other') })

        expect(software[0].name).toBe('client')
    })

    it('compares loose semver versions', () => {
        expect(isNewerVersion('v1.0.0', 'v1.1.0')).toBe(true)
        expect(isNewerVersion('v1.1.0', 'v1.1.0')).toBe(false)
        expect(isNewerVersion('v1.1.0', 'v1.0.0')).toBe(false)
        expect(isNewerVersion('?', 'v1.0.0')).toBe(false)
        expect(isNewerVersion('v1.0.0', '?')).toBe(false)
    })

    it('detects updates of git repos by their commits and of all other updaters by their versions', () => {
        expect(hasUpdate(gitRepo('klipper', { commits_behind: [convertCommit(commit('a'))] }))).toBe(true)
        expect(hasUpdate(gitRepo('klipper', { version: 'v1.0.0', remote_version: 'v2.0.0' }))).toBe(false)
        expect(hasUpdate(netStatus('mainsail', { configured_type: 'zip', remote_version: 'v1.1.0' }))).toBe(true)
        expect(hasUpdate(pythonStatus('moonraker'))).toBe(false)
    })
})
