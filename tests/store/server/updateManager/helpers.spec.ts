import { describe, expect, it } from 'vitest'
import {
    appendMessage,
    convertCommit,
    convertSoftware,
    convertVersionInfo,
    hasUpdate,
    isNewerVersion,
} from '@/store/server/updateManager/helpers'
import type {
    ServerUpdateManagerStateGitRepo,
    ServerUpdateManagerStateMessage,
} from '@/store/server/updateManager/types'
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

describe('server/updateManager/helpers appendMessage', () => {
    const log = (...messages: string[]) =>
        messages
            .reduce<ServerUpdateManagerStateMessage[]>(
                (entries, message) => appendMessage(entries, { application: 'full', date: new Date(), message }),
                []
            )
            .map((entry) => entry.message)

    it('replaces the previous message of the same progress', () => {
        expect(log('Loading cache...0%', 'Loading cache...83%', 'Loading cache...0%', 'Loading cache...100%')).toEqual([
            'Loading cache...100%',
        ])
        expect(log('Download...7%, Remaining: 134 MiB', 'Download...9%, Remaining: 132 MiB, Speed: 1 MiB/s')).toEqual([
            'Download...9%, Remaining: 132 MiB, Speed: 1 MiB/s',
        ])
        expect(
            log('Downloading sailhand: 224 KiB / 22413 KiB [1%]', 'Downloading sailhand: 22413 KiB / 22413 KiB [100%]')
        ).toEqual(['Downloading sailhand: 22413 KiB / 22413 KiB [100%]'])
    })

    it('keeps a running progress below the package messages', () => {
        expect(log('Install...1%', 'Preparing: libc6 (2.41)', 'Installing: libc6 (2.41)')).toEqual([
            'Preparing: libc6 (2.41)',
            'Installing: libc6 (2.41)',
            'Install...1%',
        ])
        expect(log('Download updateinfo...0%', 'GET: http://deb.debian.org/debian trixie InRelease')).toEqual([
            'GET: http://deb.debian.org/debian trixie InRelease',
            'Download updateinfo...0%',
        ])
    })

    it('adds package messages below a finished progress', () => {
        const messages = ['Loading cache...100%', 'Downloading: libc6 (2.41)']

        expect(log(...messages)).toEqual(messages)
    })

    it('adds all other messages below a running progress', () => {
        const messages = [
            'Install...99%',
            'Transaction Update packages: Exit Success, Run time: 136.21 seconds',
            'Package update finished...',
        ]

        expect(log(...messages)).toEqual(messages)
        expect(log('Install...50%', 'Error: broken')).toEqual(['Install...50%', 'Error: broken'])
    })

    it('moves a progress to the end if there are other messages in between', () => {
        expect(log('Install...1%', 'Other message', 'Install...2%')).toEqual(['Other message', 'Install...2%'])
    })

    it('keeps a finished progress if the same progress starts again', () => {
        expect(log('Loading cache...100%', 'Loading cache...0%', 'Loading cache...50%')).toEqual([
            'Loading cache...100%',
            'Loading cache...50%',
        ])
    })

    it('keeps the finished progress of every repo in a full update', () => {
        const messages = [
            'Resolving deltas: 100% (8/8), completed with 7 local objects.',
            'From https://github.com/Klipper3d/klipper',
            'Resolving deltas: 100% (3/3), completed with 2 local objects.',
        ]

        expect(log(...messages)).toEqual(messages)
    })

    it('replaces a directly repeated finished progress', () => {
        expect(log('Loading cache...100%', 'Loading cache...100%')).toEqual(['Loading cache...100%'])
    })

    it('only keeps the last step of a progress with carriage returns', () => {
        expect(
            log(
                'remote: Counting objects:  50% (1/2)        \rremote: Counting objects: 100% (2/2), done.        ',
                'Updating files:  96% (27/28)\rUpdating files: 100% (28/28)\rUpdating files: 100% (28/28), done.\r'
            )
        ).toEqual(['remote: Counting objects: 100% (2/2), done.', 'Updating files: 100% (28/28), done.'])
    })

    it('keeps the line breaks of a message', () => {
        expect(log('first\r\nsecond\n\n  third')).toEqual(['first\nsecond\n\n  third'])
    })

    it('keeps different progresses separate', () => {
        const messages = [
            'Downloading foo1: 1 KiB / 2 KiB [50%]',
            'Downloading foo2: 1 KiB / 2 KiB [50%]',
            'remote: Counting objects: 50% (1/2)',
            'remote: Compressing objects: 50% (1/2)',
        ]

        expect(log(...messages)).toEqual(messages)
    })

    it('does not replace or move the progress of another application', () => {
        const entry = (application: string, message: string) => ({ application, date: new Date(), message })
        const running = entry('klipper', 'Install...50%')
        const finished = entry('klipper', 'Install...100%')
        const progress = entry('system', 'Install...100%')
        const packageMessage = entry('system', 'Preparing: libc6 (2.41)')

        expect(appendMessage([running], progress)).toEqual([running, progress])
        expect(appendMessage([finished], progress)).toEqual([finished, progress])
        expect(appendMessage([running], packageMessage)).toEqual([running, packageMessage])
    })

    it('keeps repeated messages without a progress', () => {
        const messages = ['Preparing: libc6 (2:2.41)', 'Preparing: libc6 (2:2.41)', 'GET: http://foo/a5%20b']

        expect(log(...messages)).toEqual(messages)
    })
})
