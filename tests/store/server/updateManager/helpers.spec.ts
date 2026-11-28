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

describe('server/updateManager/helpers', () => {
    it('converts the commit date from a string to a number', () => {
        expect(convertCommit(commit('a', '1644534721'))).toEqual({ ...commit('a'), date: 1644534721 })
    })

    it('converts the commits of git repos and keeps other updaters as they are', () => {
        const git = gitRepoStatus('klipper', { commits_behind: [commit('a', '100'), commit('b', '200')] })
        const web = netStatus('mainsail')

        const converted = convertSoftware(git) as ServerUpdateManagerStateGitRepo
        expect(converted.commits_behind.map((c) => c.date)).toEqual([100, 200])
        expect(convertSoftware(web)).toBe(web)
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
