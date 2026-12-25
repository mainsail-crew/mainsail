<template>
    <div>
        <v-dialog
            v-model="show"
            persistent
            fullscreen
            hide-overlay
            :transition="false"
            @close="close"
            @keydown.esc="escClose"
            @keydown.ctrl.shift.s.prevent="requestRestart()"
            @keydown.meta.shift.s.prevent="requestRestart()"
            @keydown.ctrl.s.exact.prevent="save()"
            @keydown.meta.s.exact.prevent="save()">
            <panel card-class="editor-dialog" :icon="editorIcon" title="">
                <template #buttons-title>
                    <editor-tab-bar
                        v-if="show"
                        :tabs="tabs"
                        :active-key="activeKey"
                        :root="fileroot"
                        :disabled="busy || loaderBool"
                        @activate="activateTab"
                        @close="closeTab"
                        @select="openSearchedFile" />
                </template>
                <template #buttons>
                    <v-btn
                        v-if="!markdownPreview"
                        :title="$t('Editor.DeviceDialog').toString()"
                        :icon="$vuetify.breakpoint.mdAndDown"
                        text
                        tile
                        class="d-none d-md-flex"
                        @click="dialogDevices = true">
                        <v-icon small :class="{ 'mr-1': $vuetify.breakpoint.lgAndUp }">{{ mdiUsb }}</v-icon>
                        <span v-if="$vuetify.breakpoint.lgAndUp">{{ $t('Editor.DeviceDialog') }}</span>
                    </v-btn>
                    <v-btn v-if="isMarkdown && isWriteable" text tile @click="markdownEditing = !markdownEditing">
                        <v-icon small class="mr-1">
                            {{ markdownToggleIcon }}
                        </v-icon>
                        {{ markdownToggleLabel }}
                    </v-btn>
                    <v-btn
                        v-if="restartServiceName === 'klipper'"
                        :title="$t('Editor.ConfigReference').toString()"
                        :icon="$vuetify.breakpoint.mdAndDown"
                        text
                        tile
                        :href="klipperConfigReference"
                        target="_blank"
                        class="d-none d-md-flex">
                        <v-icon small :class="{ 'mr-1': $vuetify.breakpoint.lgAndUp }">{{ mdiHelp }}</v-icon>
                        <span v-if="$vuetify.breakpoint.lgAndUp">{{ $t('Editor.ConfigReference') }}</span>
                    </v-btn>
                    <v-btn
                        v-if="existsFileStructure"
                        :title="$t('Editor.FileStructure').toString()"
                        :icon="$vuetify.breakpoint.mdAndDown"
                        text
                        tile
                        class="d-none d-md-flex"
                        @click="toggleFileStructure">
                        <v-icon small :class="{ 'mr-1': $vuetify.breakpoint.lgAndUp }">
                            {{ mdiFormatListCheckbox }}
                        </v-icon>
                        <span v-if="$vuetify.breakpoint.lgAndUp">{{ $t('Editor.FileStructure') }}</span>
                    </v-btn>
                    <v-btn
                        v-if="restartServiceNameExists"
                        :title="$t('Editor.SaveRestart').toString()"
                        :icon="$vuetify.breakpoint.mdAndDown"
                        color="primary"
                        text
                        tile
                        class="d-none d-sm-flex"
                        @click="requestRestart">
                        <v-icon small :class="{ 'mr-1': $vuetify.breakpoint.lgAndUp }">{{ mdiRestart }}</v-icon>
                        <span v-if="$vuetify.breakpoint.lgAndUp">{{ $t('Editor.SaveRestart') }}</span>
                    </v-btn>
                    <v-btn v-if="isWriteable && !markdownPreview" icon tile @click="save">
                        <v-icon>{{ mdiContentSave }}</v-icon>
                    </v-btn>
                    <v-btn icon tile @click="close">
                        <v-icon>{{ mdiCloseThick }}</v-icon>
                    </v-btn>
                </template>
                <v-card-text class="pa-0 d-flex editor-body">
                    <template v-if="show">
                        <codemirror-async
                            v-for="tab in tabs"
                            v-show="!markdownPreview || tab.key !== activeKey"
                            :key="tab.key"
                            :ref="'editor-' + tab.key"
                            :value="tab.sourcecode"
                            :name="tab.filename"
                            :file-extension="extensionOf(tab.filename)"
                            :include-navigation="tab.fileroot === 'config' && extensionOf(tab.filename) === 'cfg'"
                            :include-directory="tab.filepath"
                            :include-files="includeFiles"
                            :read-only="busy || !tab.permissions.includes('w')"
                            class="codemirror"
                            :class="{
                                withSidebar: existsFileStructure && fileStructureSidebar,
                                'editor-inactive': tab.key !== activeKey,
                            }"
                            @input="onInput(tab, $event)"
                            @openInclude="openInclude"
                            @ready="editorReady(tab, $event)"
                            @lineChange="tab.key === activeKey && lineChanges($event)" />
                        <markdown-preview-async v-if="markdownPreview" :source="sourcecode" :source-url="sourceUrl" />
                    </template>
                    <div v-if="existsFileStructure && fileStructureSidebar" class="d-none d-md-flex structure-sidebar">
                        <v-treeview
                            activatable
                            dense
                            :active="structureActive"
                            :open="structureOpen"
                            :item-key="treeviewItemKeyProp"
                            :items="configFileStructure"
                            class="w-100"
                            @update:active="activeChanges">
                            <template #label="{ item }">
                                <div
                                    class="cursor-pointer _structure-sidebar-item"
                                    :class="
                                        item.type == 'item' ? '_structure-sidebar-key' : '_structure-sidebar-section'
                                    "
                                    @click="activeChangesItemClick">
                                    {{ item.name }}
                                </div>
                            </template>
                            <template v-if="restartServiceName === 'klipper'" #append="{ item }">
                                <v-btn
                                    v-if="item.type == 'section'"
                                    icon
                                    small
                                    plain
                                    color="grey darken-2"
                                    :href="klipperConfigReference + '#' + item.name.split(' ')[0]"
                                    target="_blank">
                                    <v-icon small class="mr-1">{{ mdiHelpCircle }}</v-icon>
                                </v-btn>
                            </template>
                        </v-treeview>
                    </div>
                </v-card-text>
            </panel>
        </v-dialog>
        <v-dialog :value="dialogConfirmChange" persistent :width="600">
            <panel
                card-class="editor-confirm-change-dialog"
                :icon="mdiHelpCircle"
                :title="$t(confirmingRestart ? 'Editor.SaveRestart' : 'Editor.UnsavedChanges')"
                :margin-bottom="false">
                <template #buttons>
                    <v-btn icon tile :disabled="loaderBool" @click="cancelConfirmation">
                        <v-icon>{{ mdiCloseThick }}</v-icon>
                    </v-btn>
                </template>
                <v-card-text class="pt-3">
                    <v-row>
                        <v-col>
                            <template v-if="confirmingRestart || (pendingAction === 'editor' && dirtyTabs.length > 1)">
                                <p v-if="confirmingRestart" class="body-1 mb-2">
                                    {{ $t('Editor.ConfirmRestart', { service: restartServiceName }) }}
                                </p>
                                <p v-else class="body-1 mb-2">{{ $t('Editor.UnsavedChangesMultiple') }}</p>
                                <ul class="body-2 mb-2">
                                    <li v-for="tab in confirmationTabs" :key="tab.key">{{ tab.key }}</li>
                                </ul>
                            </template>
                            <p v-else class="body-1 mb-2">
                                {{ $t('Editor.UnsavedChangesMessage', { filename: pendingFilename }) }}
                            </p>
                            <p v-if="!confirmingRestart" class="body-2">{{ $t('Editor.UnsavedChangesSubMessage') }}</p>
                        </v-col>
                    </v-row>
                </v-card-text>
                <v-card-actions v-if="confirmingRestart">
                    <v-spacer />
                    <v-btn text @click="cancelConfirmation">{{ $t('Buttons.Cancel') }}</v-btn>
                    <v-btn
                        text
                        color="primary"
                        :disabled="!restartServiceNameExists || loaderBool"
                        @click="confirmRestart">
                        {{ $t('Editor.SaveAllRestart') }}
                    </v-btn>
                </v-card-actions>
                <v-card-actions v-else>
                    <v-spacer />
                    <v-btn text :disabled="loaderBool" @click="discardChanges">
                        {{ $t('Editor.DontSave') }}
                    </v-btn>
                    <v-btn text color="primary" :disabled="loaderBool" @click="saveAndClose">
                        {{ $t('Editor.SaveClose') }}
                    </v-btn>
                    <template v-if="restartServiceNameExists && pendingAction === 'editor'">
                        <v-btn text color="primary" :disabled="loaderBool" @click="requestRestart">
                            {{ $t('Editor.SaveRestart') }}
                        </v-btn>
                    </template>
                </v-card-actions>
            </panel>
        </v-dialog>
        <v-overlay :value="busy" :z-index="300"><v-progress-circular indeterminate /></v-overlay>
        <devices-dialog v-model="dialogDevices" />
    </div>
</template>

<script lang="ts">
import { Component, Mixins, Watch } from 'vue-property-decorator'
import BaseMixin from '@/components/mixins/base'
import { escapePath, hashEditorContent, splitExtension, windowBeforeUnloadFunction } from '@/plugins/helpers'
import Panel from '@/components/ui/Panel.vue'
import CodemirrorAsync from '@/components/inputs/CodemirrorAsync'
import type Codemirror from '@/components/inputs/Codemirror.vue'
import {
    mdiCloseThick,
    mdiContentSave,
    mdiFileDocumentOutline,
    mdiFileDocumentEditOutline,
    mdiHelp,
    mdiHelpCircle,
    mdiRestart,
    mdiUsb,
    mdiFormatListCheckbox,
} from '@mdi/js'
import DevicesDialog from '@/components/dialogs/DevicesDialog.vue'
import type { FileListChangedNotification } from '@/types/moonraker/FileManagerRPC'
import { ConfigFileSection } from '@/store/files/types'
import type { EditorView } from '@codemirror/view'
import { EditorPositionMemory } from '@/plugins/codemirror/EditorPositionMemory'

import EditorTabBar from '@/components/editor/EditorTabBar.vue'
import { EDITOR_REQUEST_TIMEOUT, EditorFile, EditorTab, listReadableFiles } from '@/components/editor/editorFiles'
import { resolveIncludePath } from '@/plugins/codemirror/configIncludes'

const tabKey = (root: string, path: string, name: string) => [root, path, name].filter(Boolean).join('/')

const editorPositions = new EditorPositionMemory()

@Component({
    components: {
        DevicesDialog,
        EditorTabBar,
        Panel,
        CodemirrorAsync,
        MarkdownPreviewAsync: () => import('@/components/inputs/MarkdownPreview.vue'),
    },
})
export default class TheEditor extends Mixins(BaseMixin) {
    busy = false
    includeFiles: string[] = []
    tabs: EditorTab[] = []
    activeKey: string | null = null
    pendingAction: 'editor' | 'restart' | EditorTab | null = null
    dialogDevices = false
    markdownEditing = false
    treeviewItemKeyProp = 'line' as const
    structureActive: number[] = []
    structureOpen: number[] = []
    structureActiveChangedBySidebar: boolean = false

    private includeFilesRequest = 0
    private unsubscribeFiles?: () => void
    private includeRefreshTimer?: ReturnType<typeof setTimeout>

    /**
     * Icons
     */
    mdiCloseThick = mdiCloseThick
    mdiHelp = mdiHelp
    mdiContentSave = mdiContentSave
    mdiRestart = mdiRestart
    mdiHelpCircle = mdiHelpCircle
    mdiFileDocumentEditOutline = mdiFileDocumentEditOutline
    mdiFileDocumentOutline = mdiFileDocumentOutline
    mdiUsb = mdiUsb
    mdiFormatListCheckbox = mdiFormatListCheckbox

    get activeTab(): EditorTab | null {
        return this.tabs.find((tab) => tab.key === this.activeKey) ?? null
    }

    get storeFileKey(): string {
        return this.filename ? tabKey(this.fileroot, this.filepath, this.filename) : ''
    }

    get dirtyTabs(): EditorTab[] {
        return this.tabs.filter((tab) => tab.changed && tab.permissions.includes('w'))
    }

    get dialogConfirmChange(): boolean {
        return this.pendingAction !== null
    }

    get confirmingRestart(): boolean {
        return this.pendingAction === 'restart'
    }

    get confirmationTabs(): EditorTab[] {
        // The active file is uploaded last to trigger the restart, even if unchanged.
        if (!this.confirmingRestart || !this.activeTab || this.activeTab.changed) return this.dirtyTabs
        return [...this.dirtyTabs, this.activeTab]
    }

    get pendingFilename(): string {
        if (this.pendingAction === 'editor') return this.dirtyTabs[0]?.filename ?? this.filename
        return this.pendingAction && this.pendingAction !== 'restart' ? this.pendingAction.filename : this.filename
    }

    get includeNavigation(): boolean {
        return this.fileroot === 'config' && this.fileExtension === 'cfg'
    }

    get loaderBool(): boolean {
        const loaders = this.$store.state.editor.loaders
        return (loaders?.download?.isLoading ?? false) || (loaders?.upload?.isLoading ?? false)
    }

    get changed() {
        return this.$store.state.editor.changed ?? false
    }

    get anyChanged() {
        return this.dirtyTabs.length > 0
    }

    get show() {
        return this.$store.state.editor.bool ?? false
    }

    get filepath(): string {
        return this.$store.state.editor.filepath ?? ''
    }

    get filename(): string {
        return this.$store.state.editor.filename ?? ''
    }

    get filenameWithoutExtension(): string {
        return splitExtension(this.filename).name
    }

    /** Lowercase extension without the dot, e.g. 'cfg' */
    get fileExtension() {
        return splitExtension(this.filename).extension.slice(1).toLowerCase()
    }

    get fileroot() {
        return this.$store.state.editor.fileroot ?? 'gcodes'
    }

    get isMarkdown() {
        return this.fileExtension === 'md'
    }

    get markdownPreview() {
        return this.isMarkdown && (!this.markdownEditing || !this.isWriteable)
    }

    get editorIcon(): string {
        return this.isWriteable && !this.markdownPreview ? this.mdiFileDocumentEditOutline : this.mdiFileDocumentOutline
    }

    get markdownToggleIcon(): string {
        return this.markdownPreview ? this.mdiFileDocumentEditOutline : this.mdiFileDocumentOutline
    }

    get markdownToggleLabel() {
        return this.markdownPreview ? this.$t('Editor.Edit') : this.$t('Editor.Preview')
    }

    get sourceUrl() {
        const path = [this.fileroot, this.filepath, this.filename].filter(Boolean).join('/')
        return `${this.$store.getters['socket/getUrl']}/server/files/${escapePath(path)}`
    }

    get permissions(): string {
        return this.$store.state.editor.permissions ?? 'r'
    }

    get isWriteable() {
        return this.permissions.includes('w')
    }

    get sourcecode() {
        return this.$store.state.editor.sourcecode ?? ''
    }

    set sourcecode(newVal) {
        this.$store.dispatch('editor/updateSourcecode', newVal)
    }

    get availableServices() {
        return this.$store.state.server.system_info?.available_services ?? []
    }

    get restartAllowedOrPossible() {
        if (!this.isWriteable) return null
        if (['printing', 'paused'].includes(this.printer_state)) return null

        return true
    }

    get restartServiceName() {
        // check for generic services <service>.conf (like moonraker.conf, crowsnest.conf, sonar.conf)
        if (this.availableServices.includes(this.filenameWithoutExtension) && this.fileExtension === 'conf')
            return this.filenameWithoutExtension

        // old webcam service DEPRECATED
        if (this.filename.startsWith('webcam') && ['conf', 'txt'].includes(this.fileExtension)) return 'webcamd'

        // check for mooncord config files
        if (this.filename.startsWith('mooncord') && this.fileExtension === 'json') return 'mooncord'

        // fallback for moonraker with multi instances
        if (this.filename === 'moonraker.conf') return 'moonraker'

        // all .cfg files will be klipper config files
        if (this.fileExtension === 'cfg') return 'klipper'

        return null
    }

    get restartServiceNameExists() {
        if (!this.restartAllowedOrPossible) return false

        // hide the button, if there is no service found
        if (this.restartServiceName === null) return false

        // klipper and moonraker uses specific api calls instead of generic service restart
        if (['klipper', 'moonraker'].includes(this.restartServiceName)) return true

        return this.availableServices.includes(this.restartServiceName)
    }

    get confirmUnsavedChanges() {
        return this.$store.state.gui.editor.confirmUnsavedChanges ?? false
    }

    get escToClose() {
        return this.$store.state.gui.editor.escToClose ?? false
    }

    get fileStructureSidebar() {
        return this.$store.state.gui.editor.fileStructureSidebar
    }

    set fileStructureSidebar(newVal) {
        this.$store.dispatch('gui/saveSetting', { name: 'editor.fileStructureSidebar', value: newVal })
    }

    get configFileStructure(): ConfigFileSection[] {
        if (!['conf', 'cfg'].includes(this.fileExtension)) return []

        const lines = this.sourcecode.split(/\n/gi)
        const regex = /^[^#\S]*?(\[(?<section>.*?)]|(?<name>\w+)\s*?[:=])/gim
        const structure: ConfigFileSection[] = []

        for (let i = 0; i < lines.length; i++) {
            const line = lines[i]
            const matches = [...line.matchAll(regex)]

            // break if no matches were found
            if (matches.length === 0) continue

            const match = matches[0]
            if (match.groups?.section) {
                structure.push({
                    name: match.groups.section,
                    type: 'section',
                    line: i + 1,
                    children: [],
                })

                continue
            }

            if (structure.length && match.groups?.name) {
                structure[structure.length - 1]['children'].push({
                    name: match.groups.name,
                    type: 'item',
                    line: i + 1,
                })
            }
        }

        return structure
    }

    get existsFileStructure() {
        return this.configFileStructure.length > 0
    }

    @Watch('storeFileKey')
    storeFileKeyChanged(key: string) {
        if (!key || !this.show) return
        if (!this.tabs.some((tab) => tab.key === key)) {
            this.tabs.push({
                key,
                fileroot: this.fileroot,
                filepath: this.filepath,
                filename: this.filename,
                permissions: this.permissions,
                sourcecode: this.sourcecode,
                loadedHash: this.$store.state.editor.loadedHash,
                changed: false,
                openedFrom: this.activeKey,
            })
        }
        this.activeKey = key
        this.markdownEditing = false
        this.structureActive = []
        this.structureOpen = []
    }

    @Watch('$store.state.editor.loadedHash')
    loadedHashChanged(hash: string) {
        const tab = this.activeTab
        if (!tab || tab.key !== this.storeFileKey) return
        tab.loadedHash = hash
        tab.changed = hashEditorContent(tab.sourcecode) !== hash
    }

    @Watch('anyChanged')
    changedChanged(newVal: boolean) {
        if (!newVal) {
            window.removeEventListener('beforeunload', windowBeforeUnloadFunction)
            return
        }

        if (this.confirmUnsavedChanges) window.addEventListener('beforeunload', windowBeforeUnloadFunction)
    }

    @Watch('show')
    showChanged(show: boolean) {
        this.markdownEditing = false
        if (show) return
        this.stopWatchingIncludeFiles()
        this.cancelConfirmation()
        this.includeFiles = []
        this.tabs = []
        this.activeKey = null
    }

    beforeDestroy() {
        this.stopWatchingIncludeFiles()
    }

    getEditor(): typeof Codemirror | undefined {
        const ref = this.$refs['editor-' + this.activeKey]
        return (Array.isArray(ref) ? ref[0] : ref) as typeof Codemirror | undefined
    }

    extensionOf(filename: string): string {
        return splitExtension(filename).extension.slice(1).toLowerCase()
    }

    async openSearchedFile(file: EditorFile) {
        if (this.busy || this.loaderBool) return
        const key = tabKey(this.fileroot, '', file.path)
        if (this.tabs.some((tab) => tab.key === key)) return this.activateTab(key)

        this.busy = true
        try {
            await this.openPath(this.fileroot, file)
        } finally {
            this.busy = false
        }
    }

    // Only subscribe while the editor has a config file open. An include can
    // become clickable without switching tabs when a file is created elsewhere.
    watchIncludeFiles() {
        this.unsubscribeFiles = this.$store.subscribeAction(({ type, payload }) => {
            if (type !== 'files/onFilelistChanged') return
            const { item, source_item, action } = payload as FileListChangedNotification
            if (item.root !== 'config' && source_item?.root !== 'config') return
            if (action === 'modify_file') return
            clearTimeout(this.includeRefreshTimer)
            this.includeRefreshTimer = setTimeout(() => {
                void this.loadIncludeFiles().catch(() => {})
            }, 250)
        })
    }

    stopWatchingIncludeFiles() {
        clearTimeout(this.includeRefreshTimer)
        this.unsubscribeFiles?.()
        this.unsubscribeFiles = undefined
        this.includeFilesRequest++
    }

    async loadIncludeFiles() {
        clearTimeout(this.includeRefreshTimer)
        const request = ++this.includeFilesRequest
        const files = await listReadableFiles(this.$store.getters['socket/getUrl'], 'config')
        if (request !== this.includeFilesRequest || !this.show || this.fileroot !== 'config') return null
        this.includeFiles = files.map((file) => file.path)
        return files
    }

    onInput(tab: EditorTab, content: string) {
        if (!tab.permissions.includes('w') || content === tab.sourcecode) return
        tab.sourcecode = content
        if (tab.key !== this.activeKey) {
            tab.changed = hashEditorContent(content) !== tab.loadedHash
            return
        }
        this.sourcecode = content
        tab.changed = this.changed
    }

    activateTab(key: string, focusEditor = true) {
        const tab = this.tabs.find((tab) => tab.key === key)
        if (!tab || key === this.activeKey || this.busy || this.dialogConfirmChange) return
        // the storeFileKey watcher switches activeKey once the store mirrors this tab
        this.$store.commit('editor/restoreTab', {
            filename: tab.filename,
            fileroot: tab.fileroot,
            filepath: tab.filepath,
            permissions: tab.permissions,
            sourcecode: tab.sourcecode,
            loadedHash: tab.loadedHash,
        })
        if (focusEditor) this.$nextTick(() => this.getEditor()?.cminstance?.focus())
    }

    async openInclude(include: string) {
        if (!this.includeNavigation || this.busy || this.loaderBool) return
        const path = resolveIncludePath(this.filepath, include)
        if (!path) return
        if (this.tabs.some((tab) => tab.key === tabKey('config', '', path))) {
            return this.activateTab(tabKey('config', '', path))
        }

        this.busy = true
        try {
            const files = await this.loadIncludeFiles()
            if (!files) return
            const file = files.find((file) => file.path === path)
            if (!file) {
                this.$toast.error(this.$t('Editor.IncludeNotFound', { path }).toString())
                return
            }
            await this.openPath('config', file)
        } catch {
            this.$toast.error(this.$t('Editor.FailedLoad', { filename: path }).toString())
        } finally {
            this.busy = false
        }
    }

    /** Opens a file of the given root in a new tab, after checking for an existing tab. */
    async openPath(root: string, file: EditorFile) {
        const separator = file.path.lastIndexOf('/')
        // on success, the storeFileKey watcher adds the new tab
        await this.$store.dispatch('editor/openFile', {
            root,
            path: file.path.slice(0, Math.max(0, separator)),
            filename: file.path.slice(separator + 1),
            permissions: file.permissions,
            size: file.size,
            timeout: EDITOR_REQUEST_TIMEOUT,
        })
    }

    closeTab(key: string) {
        if (this.tabs.length <= 1 || this.dialogConfirmChange) return
        const tab = this.tabs.find((tab) => tab.key === key)
        if (!tab || this.busy || this.loaderBool) return
        if (this.confirmUnsavedChanges && tab.changed && tab.permissions.includes('w')) {
            this.activateTab(key)
            this.pendingAction = tab
            return
        }
        this.removeTab(key)
    }

    removeTab(key: string) {
        const index = this.tabs.findIndex((tab) => tab.key === key)
        if (index === -1) return
        const [removed] = this.tabs.splice(index, 1)
        this.tabs.forEach((tab) => {
            if (tab.openedFrom === key) tab.openedFrom = removed.openedFrom
        })
        if (!this.tabs.length) {
            this.$store.dispatch('editor/close')
            return
        }
        if (key !== this.activeKey) return
        this.activeKey = null
        const next =
            this.tabs.find((tab) => tab.key === removed.openedFrom) ?? this.tabs[Math.min(index, this.tabs.length - 1)]
        this.activateTab(next.key)
    }

    async saveTab(tab: EditorTab, restartServiceName: string | null = null): Promise<boolean> {
        if (!tab.permissions.includes('w')) return false
        const content = tab.sourcecode
        const saved = await this.$store.dispatch('editor/saveFile', {
            content,
            restartServiceName,
            target: { filename: tab.filename, fileroot: tab.fileroot, filepath: tab.filepath },
        })
        if (saved && tab.key !== this.storeFileKey) {
            tab.loadedHash = hashEditorContent(content)
            tab.changed = hashEditorContent(tab.sourcecode) !== tab.loadedHash
        }
        return saved
    }

    requestRestart() {
        if (this.busy || this.loaderBool || !this.restartServiceNameExists || this.confirmingRestart) return
        if (this.dirtyTabs.some((tab) => tab.key !== this.activeKey)) {
            this.pendingAction = 'restart'
            return
        }
        void this.saveAll(this.restartServiceName)
    }

    confirmRestart() {
        if (!this.confirmingRestart || !this.restartServiceNameExists || this.busy || this.loaderBool) return
        return this.saveAll(this.restartServiceName)
    }

    /** Saves every modified tab; the active tab is saved last and triggers the restart, if any. */
    async saveAll(restartServiceName: string | null = null): Promise<boolean> {
        if (this.busy || this.loaderBool) return false
        this.busy = true
        try {
            this.cancelConfirmation()
            const others = this.dirtyTabs.filter((tab) => tab.key !== this.activeKey)
            for (const tab of others) {
                if (!(await this.saveTab(tab))) return false
            }
            const active = this.activeTab
            if (!active || !active.permissions.includes('w')) return true
            if (!active.changed && restartServiceName === null) return true
            return await this.saveTab(active, restartServiceName)
        } finally {
            this.busy = false
        }
    }

    cancelConfirmation() {
        this.pendingAction = null
    }

    async saveAndClose() {
        if (this.busy || this.loaderBool) return
        const pending = this.pendingAction
        if (!pending || pending === 'restart') return
        if (pending !== 'editor') {
            this.busy = true
            try {
                if (!(await this.saveTab(pending))) return
            } finally {
                this.busy = false
            }
            this.cancelConfirmation()
            this.removeTab(pending.key)
            return
        }
        if (await this.saveAll(null)) this.$store.dispatch('editor/close')
    }

    toggleFileStructure() {
        this.fileStructureSidebar = !this.fileStructureSidebar
    }

    editorReady(tab: EditorTab, view: EditorView) {
        if (tab.fileroot === 'config' && this.extensionOf(tab.filename) === 'cfg' && !this.unsubscribeFiles) {
            this.watchIncludeFiles()
            void this.loadIncludeFiles().catch(() => {})
        }

        if (tab.fileroot !== 'config') return

        editorPositions.restore(
            view,
            JSON.stringify([this.$store.getters['socket/getUrl'], tab.fileroot, tab.filepath, tab.filename])
        )
    }

    escClose() {
        if (this.dialogConfirmChange || this.busy) return
        if (this.escToClose) this.close()
    }

    close() {
        if (this.busy) return
        if (this.confirmUnsavedChanges && this.anyChanged) {
            this.pendingAction = 'editor'
        } else this.$store.dispatch('editor/close')
    }

    discardChanges() {
        if (this.busy || this.loaderBool) return
        const pending = this.pendingAction
        if (!pending || pending === 'restart') return
        this.cancelConfirmation()
        if (pending !== 'editor') return this.removeTab(pending.key)
        this.$store.dispatch('editor/close')
    }

    save() {
        if (!this.isWriteable || this.busy || this.loaderBool || this.dialogConfirmChange) return
        const tab = this.activeTab
        if (tab) void this.saveTab(tab)
    }

    // Relies on event bubbling to flip the flag before treeview active change is handled
    activeChangesItemClick() {
        this.structureActiveChangedBySidebar = true
    }

    activeChanges(activeItems: Array<ConfigFileSection[typeof this.treeviewItemKeyProp]>) {
        if (!this.structureActiveChangedBySidebar) {
            return
        }

        this.structureActiveChangedBySidebar = false

        if (!activeItems.length) {
            return
        }

        this.getEditor()?.gotoLine(activeItems[0])
    }

    lineChanges(line: number) {
        this.configFileStructure?.map((item) => {
            if (item.line == line) {
                this.structureActive = [line]
            } else {
                item.children?.map((child) => {
                    if (child.line == line) {
                        this.structureActive = [line]
                        if (!this.structureOpen.includes(item.line)) this.structureOpen.push(item.line)
                    }
                })
            }
        })
    }
}
</script>
<style scoped>
::v-deep .ͼ1 .cm-panel.cm-search *:focus:not(.focus-visible) {
    outline: none;
}

::v-deep .ͼ1 .cm-panel.cm-search input[type='checkbox'] {
    width: 2.2em;
    height: 2.2em;
    color: dodgerblue;
    vertical-align: middle;
    -webkit-appearance: none;
    border: 10px;
    outline: 0;
    flex-grow: 0;
    border-radius: 4px;
    background: var(--v-toolbar-base);
    transition: background 300ms;
    cursor: pointer;
    margin-right: 0.5em;
}

/* Pseudo element for check styling */

::v-deep .ͼ1 .cm-panel.cm-search input[type='checkbox']::before {
    content: '';
    color: transparent;
    display: block;
    width: inherit;
    height: inherit;
    border-radius: inherit;
    border: 2px;
    background-color: transparent;
    background-size: contain;
    box-shadow: inset 0 0 0 1px #ccd3d8;
    font-size: 16px;
}

/* Checked */

::v-deep .ͼ1 .cm-panel.cm-search input[type='checkbox']:checked {
    background-color: var(--color-primary);
}

::v-deep .ͼ1 .cm-panel.cm-search input[type='checkbox']:checked::before {
    box-shadow: none;
    background-color: var(--color-primary);
    background-image: url("data:image/svg+xml,%3Csvg xmlns='http://www.w3.org/2000/svg' width='24' height='24' viewBox='0 0 24 24'%3E %3Cpath d='M15.88 8.29L10 14.17l-1.88-1.88a.996.996 0 1 0-1.41 1.41l2.59 2.59c.39.39 1.02.39 1.41 0L17.3 9.7a.996.996 0 0 0 0-1.41c-.39-.39-1.03-.39-1.42 0z' fill='%23fffff'/%3E %3C/svg%3E");
}

@media screen and (min-width: 960px) {
    .codemirror:not(.withSidebar) {
        width: 100%;
    }
    .codemirror.withSidebar {
        width: calc(100% - 300px);
    }
}

.editor-body {
    position: relative;
}

.editor-inactive {
    position: absolute;
    top: 0;
    left: 0;
    visibility: hidden;
    pointer-events: none;
}

.structure-sidebar {
    position: relative;
    z-index: 1;
    width: 300px;
    overflow-y: auto;
    max-height: calc(100vh - 48px);
    border-left: 1px solid #272727;
    box-shadow: -4px 0 8px rgba(0, 0, 0, 0.35);
    clip-path: inset(0 0 0 -12px);
}

html.theme--light .structure-sidebar {
    border-left-color: rgba(0, 0, 0, 0.12);
    box-shadow: -4px 0 8px rgba(0, 0, 0, 0.12);
}

._structure-sidebar-item {
    text-overflow: ellipsis;
    overflow: hidden;
    white-space: nowrap;
}

._structure-sidebar-section {
    color: #4ec9b0;
}

._structure-sidebar-key {
    color: #569cd6;
}

html.theme--light ._structure-sidebar-section {
    color: #267f99;
}

html.theme--light ._structure-sidebar-key {
    color: #0000ff;
}

::v-deep .v-treeview-node__level + .v-treeview-node__level {
    width: 12px;
}
</style>
