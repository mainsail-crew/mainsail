<template>
    <div>
        <v-row class="py-2">
            <v-col class="pl-6">
                <strong>{{ name }}</strong>
                <br />
                <template v-if="type === 'git_repo' && commitsBehind.length">
                    <a class="info--text cursor--pointer" @click="boolShowCommitList = true">
                        <v-icon small color="info" class="mr-1">{{ mdiUpdate }}</v-icon>
                        {{ versionOutput }}
                    </a>
                </template>
                <template v-else-if="type === 'python' && semverUpdatable">
                    <a class="info--text text-decoration-none" :href="pythonChangelog" target="_blank">
                        <v-icon small color="info" class="mr-1">{{ mdiUpdate }}</v-icon>
                        {{ versionOutput }}
                    </a>
                </template>
                <template v-else-if="isSemverType && semverUpdatable">
                    <a class="info--text text-decoration-none" :href="webLinkRelease" target="_blank">
                        <v-icon small color="info" class="mr-1">{{ mdiUpdate }}</v-icon>
                        {{ versionOutput }}
                    </a>
                </template>
                <span v-else>{{ versionOutput }}</span>
            </v-col>
            <v-col class="col-auto pr-6 text-right" align-self="center">
                <v-chip
                    v-if="anomalies.length > 0"
                    small
                    label
                    :outlined="!toggleAnomalies"
                    color="grey"
                    class="minwidth-0 px-1 mr-2"
                    @click="toggleAnomalies = !toggleAnomalies">
                    <v-icon small>{{ toggleAnomalies ? mdiInformationOutline : mdiInformation }}</v-icon>
                </v-chip>
                <template v-if="canRecover">
                    <v-menu :offset-y="true">
                        <template #activator="{ on, attrs }">
                            <v-chip
                                small
                                label
                                outlined
                                :color="btnColor"
                                :disabled="btnDisabled"
                                class="minwidth-0 px-2 text-uppercase"
                                v-bind="attrs"
                                v-on="on">
                                <v-icon small class="mr-1">{{ btnIcon }}</v-icon>
                                {{ btnText }}
                                <v-icon small>{{ mdiMenuDown }}</v-icon>
                            </v-chip>
                        </template>
                        <v-list dense class="py-0">
                            <v-list-item v-if="!isCorrupt" @click="doRecovery(false)">
                                <v-list-item-icon class="mr-0 pt-1">
                                    <v-icon small>{{ mdiReload }}</v-icon>
                                </v-list-item-icon>
                                <v-list-item-content>
                                    <v-list-item-title>{{ $t('Machine.UpdatePanel.SoftRecovery') }}</v-list-item-title>
                                </v-list-item-content>
                            </v-list-item>
                            <v-list-item :disabled="!existsRecoveryUrl" @click="doRecovery(true)">
                                <v-list-item-icon class="mr-0 pt-1">
                                    <v-icon small>{{ mdiReload }}</v-icon>
                                </v-list-item-icon>
                                <v-list-item-content>
                                    <v-list-item-title>{{ $t('Machine.UpdatePanel.HardRecovery') }}</v-list-item-title>
                                </v-list-item-content>
                            </v-list-item>
                        </v-list>
                    </v-menu>
                </template>
                <v-chip
                    v-else
                    small
                    label
                    outlined
                    :color="btnColor"
                    :disabled="btnDisabled"
                    class="minwidth-0 px-2 text-uppercase"
                    @click="clickUpdate">
                    <v-icon small class="mr-1">{{ btnIcon }}</v-icon>
                    {{ btnText }}
                </v-chip>
            </v-col>
        </v-row>
        <v-row v-if="warnings.length" class="mt-0">
            <v-col class="px-6 pt-0">
                <v-alert
                    v-for="(message, index) in warnings"
                    :key="'warnings_' + index"
                    dense
                    text
                    color="orange"
                    border="left"
                    :icon="mdiCloseCircle">
                    <p class="text--disabled mb-0">{{ message }}</p>
                </v-alert>
            </v-col>
        </v-row>
        <v-row v-show="toggleAnomalies" class="mt-0">
            <v-col class="px-6 pt-0">
                <v-alert
                    v-for="(message, index) in anomalies"
                    :key="'anomalies_' + index"
                    dense
                    text
                    color="grey"
                    border="left"
                    :icon="mdiInformation">
                    {{ message }}
                </v-alert>
            </v-col>
        </v-row>
        <git-commits-list v-if="gitRepo" v-model="boolShowCommitList" :repo="gitRepo" />
        <update-hint
            v-model="boolShowUpdateHint"
            :repo="repo"
            @open-commit-history="boolShowCommitList = true"
            @do-update="doUpdate" />
    </div>
</template>

<script lang="ts">
import { Component, Mixins, Prop } from 'vue-property-decorator'
import BaseMixin from '@/components/mixins/base'
import type {
    ServerUpdateManagerStateCommit,
    ServerUpdateManagerStateGitRepo,
    ServerUpdateManagerStateSoftware,
} from '@/store/server/updateManager/types'
import type { UpdateManagerSoftwareType } from '@/types/moonraker/UpdateManagerRPC'
import { isNewerVersion } from '@/store/server/updateManager/helpers'
import {
    mdiCloseCircle,
    mdiCheck,
    mdiHelpCircleOutline,
    mdiInformation,
    mdiInformationOutline,
    mdiMenuDown,
    mdiProgressUpload,
    mdiReload,
    mdiUpdate,
} from '@mdi/js'
import semver from 'semver'
import GitCommitsList from '@/components/panels/Machine/UpdatePanel/GitCommitsList.vue'
import UpdateHint from '@/components/panels/Machine/UpdatePanel/UpdateHint.vue'
@Component({
    components: { GitCommitsList, UpdateHint },
})
export default class UpdatePanelEntry extends Mixins(BaseMixin) {
    mdiInformation = mdiInformation
    mdiMenuDown = mdiMenuDown
    mdiReload = mdiReload
    mdiCloseCircle = mdiCloseCircle
    mdiUpdate = mdiUpdate
    mdiInformationOutline = mdiInformationOutline

    boolShowCommitList = false
    boolShowUpdateHint = false

    toggleAnomalies = false

    @Prop({ required: true }) readonly repo!: ServerUpdateManagerStateSoftware
    @Prop({ type: Boolean, default: false }) readonly updatesChecked!: boolean

    get name(): string {
        const description = this.repo.info_tags.find((tag) => tag.startsWith('desc='))
        if (description && description.trim() !== 'desc=') return description.replace('desc=', '').trim()

        return this.repo.name
    }

    get type(): UpdateManagerSoftwareType {
        return this.repo.configured_type
    }

    get gitRepo(): ServerUpdateManagerStateGitRepo | null {
        return this.repo.configured_type === 'git_repo' ? this.repo : null
    }

    /** All updaters except git repos are release based and use semver versions */
    get isSemverType(): boolean {
        return this.gitRepo === null
    }

    get localVersion(): string | null {
        return semver.valid(this.repo.version, { loose: true }) ? this.repo.version : null
    }

    get remoteVersion(): string | null {
        return semver.valid(this.repo.remote_version, { loose: true }) ? this.repo.remote_version : null
    }

    /** The branch is only shown if it isn't the default branch of the origin remote */
    get branchOutput(): string | null {
        if (!this.gitRepo) return null

        const { remote_alias, branch } = this.gitRepo
        if (remote_alias !== 'origin') return `${remote_alias}/${branch}`
        if (!['master', 'main'].includes(branch)) return branch

        return null
    }

    get commitsBehind(): ServerUpdateManagerStateCommit[] {
        return this.gitRepo?.commits_behind ?? []
    }

    get fullVersionString(): string | null {
        return 'full_version_string' in this.repo ? this.repo.full_version_string : null
    }

    get versionOutput(): string {
        const output = this.branchOutput ? `${this.branchOutput}: ` : ''

        if (this.semverUpdatable) {
            return `${output}${this.localVersion} > ${this.remoteVersion}`
        }

        if (this.commitsBehind.length) {
            const tmp = this.$tc('Machine.UpdatePanel.CommitsAvailable', this.commitsBehind.length, {
                count: this.commitsBehind.length,
            }).toString()

            if (this.localVersion) return `${output}${this.localVersion} > ${tmp}`

            return `${output}${tmp}`
        }

        if (this.fullVersionString) return this.fullVersionString
        if (this.localVersion) return this.localVersion

        return 'UNKNOWN'
    }

    get isValid(): boolean {
        return this.repo.is_valid
    }

    get isDirty(): boolean {
        return 'is_dirty' in this.repo && this.repo.is_dirty
    }

    get isCorrupt(): boolean {
        return this.gitRepo?.corrupt ?? false
    }

    /** A detached HEAD only blocks updates if Moonraker's debug features are disabled */
    get isDetached(): boolean {
        return !this.repo.debug_enabled && (this.gitRepo?.detached ?? false)
    }

    /** Only git repos can be recovered */
    get canRecover(): boolean {
        return this.gitRepo !== null && !this.isValid
    }

    get existsRecoveryUrl(): boolean {
        return (this.gitRepo?.recovery_url ?? '?') !== '?'
    }

    get btnDisabled(): boolean {
        if (!this.updatesChecked) return true
        if (['printing', 'paused'].includes(this.printer_state)) return true
        // invalid git repos open the recovery menu, all other invalid updaters can't be updated
        if (!this.isValid) return !this.canRecover
        if (this.isCorrupt || this.isDirty || this.commitsBehind.length) return false
        if (this.isSemverType) return !this.semverUpdatable

        return true
    }

    get btnIcon(): string {
        if (this.isDetached || !this.isValid || this.isCorrupt || this.isDirty) return mdiCloseCircle

        if (this.isSemverType) {
            if (this.semverUpdatable) return mdiProgressUpload
            else if (this.localVersion === null || this.remoteVersion === null) return mdiHelpCircleOutline
        }

        if (this.commitsBehind.length) return mdiProgressUpload

        return mdiCheck
    }

    get btnColor(): string {
        if (this.isCorrupt || this.isDetached || this.isDirty || !this.isValid) return 'orange'

        if (this.isSemverType && this.semverUpdatable) return 'primary'
        if (this.commitsBehind.length) return 'primary'

        return 'green'
    }

    get btnText() {
        if (this.isCorrupt) return this.$t('Machine.UpdatePanel.Corrupt')
        if (this.isDetached) return this.$t('Machine.UpdatePanel.Detached')
        if (this.isDirty) return this.$t('Machine.UpdatePanel.Dirty')
        if (!this.isValid) return this.$t('Machine.UpdatePanel.Invalid')

        if (this.isSemverType) {
            if (this.semverUpdatable) return this.$t('Machine.UpdatePanel.Update')
            else if (this.localVersion === null || this.remoteVersion === null)
                return this.$t('Machine.UpdatePanel.Unknown')
        }

        if (this.commitsBehind.length) return this.$t('Machine.UpdatePanel.Update')

        return this.$t('Machine.UpdatePanel.UpToDate')
    }

    get anomalies(): string[] {
        return 'anomalies' in this.repo ? this.repo.anomalies : []
    }

    get warnings(): string[] {
        return this.repo.warnings
    }

    get semverUpdatable(): boolean {
        return isNewerVersion(this.repo.version, this.repo.remote_version)
    }

    get githubRepoUrl(): string {
        return `https://github.com/${this.repo.owner}/${this.repo.repo_name}`
    }

    get webLinkRelease(): string {
        return `${this.githubRepoUrl}/releases/tag/${this.repo.remote_version}`
    }

    get pythonChangelog(): string {
        if (this.repo.configured_type !== 'python') return this.webLinkRelease

        const { channel, current_hash, remote_hash, changelog_url } = this.repo
        if (channel === 'dev') return `${this.githubRepoUrl}/compare/${current_hash}..${remote_hash}`

        return changelog_url || this.webLinkRelease
    }

    get hideUpdateWarning() {
        return this.$store.state.gui.uiSettings.hideUpdateWarnings ?? false
    }

    clickUpdate() {
        if (this.hideUpdateWarning) {
            this.doUpdate()
            return
        }

        this.boolShowUpdateHint = true
    }

    async doUpdate() {
        try {
            await this.$store.dispatch('server/updateManager/upgrade', this.repo.name)
        } catch (e) {
            window.console.error(`[UpdatePanelEntry] Failed to upgrade "${this.repo.name}"`, e)
        }
    }

    async doRecovery(hard: boolean) {
        try {
            await this.$store.dispatch('server/updateManager/recover', { name: this.repo.name, hard })
        } catch (e) {
            window.console.error(`[UpdatePanelEntry] Failed to recover "${this.repo.name}"`, e)
        }
    }

    closeCommitList() {
        this.boolShowCommitList = false
    }

    closeShowUpdateHint() {
        this.boolShowUpdateHint = false
    }
}
</script>

<style scoped></style>
