<template>
    <v-menu
        v-model="visible"
        offset-y
        :close-on-content-click="false"
        :z-index="300"
        :min-width="menuWidth"
        :max-width="menuWidth">
        <template #activator="{ attrs }">
            <v-btn
                v-bind="attrs"
                icon
                small
                class="editor-tab-add"
                :title="$t('Editor.OpenFile').toString()"
                :disabled="disabled"
                @click="open">
                <v-icon>{{ mdiPlus }}</v-icon>
            </v-btn>
        </template>
        <v-card class="editor-file-search">
            <v-text-field
                ref="searchInput"
                v-model="query"
                :placeholder="$t('Editor.SearchFiles').toString()"
                :loading="loading"
                :prepend-inner-icon="mdiMagnify"
                class="px-3 pt-3"
                dense
                outlined
                hide-details
                autofocus
                @keydown.down.prevent="moveSelection(1)"
                @keydown.up.prevent="moveSelection(-1)"
                @keydown.enter.prevent="select(results[selectedIndex])" />
            <div v-if="matches.length > results.length" class="px-3 pt-2 text-caption">
                {{ $t('Editor.ShowingFiles', { count: results.length, total: matches.length }) }}
            </div>
            <v-list ref="list" dense class="editor-file-search__list">
                <v-list-item
                    v-for="(path, index) in results"
                    :key="path"
                    :input-value="index === selectedIndex"
                    @mouseenter="selectedIndex = index"
                    @click="select(path)">
                    <v-list-item-content>
                        <v-list-item-title class="body-2 d-flex">
                            <span class="editor-tab__dir">{{ dirOf(path) }}</span>
                            {{ baseOf(path) }}
                        </v-list-item-title>
                    </v-list-item-content>
                    <v-list-item-action v-if="openPaths.includes(path)" class="my-0">
                        <v-chip small outlined>{{ $t('Editor.AlreadyOpen') }}</v-chip>
                    </v-list-item-action>
                </v-list-item>
                <v-list-item v-if="!loading && !results.length" disabled>
                    {{ $t('Editor.NoFilesFound') }}
                </v-list-item>
            </v-list>
        </v-card>
    </v-menu>
</template>

<script lang="ts">
import { Component, Prop, Vue, Watch } from 'vue-property-decorator'
import { mdiMagnify, mdiPlus } from '@mdi/js'
import { EditorFile, listReadableFiles } from '@/components/editor/editorFiles'

const RESULT_LIMIT = 50

@Component
export default class EditorFilePicker extends Vue {
    @Prop({ type: String, required: true }) declare readonly root: string
    @Prop({ type: Array, required: true }) declare readonly openPaths: string[]
    @Prop({ type: Boolean, default: false }) declare readonly disabled: boolean

    mdiMagnify = mdiMagnify
    mdiPlus = mdiPlus
    visible = false
    loading = false
    files: EditorFile[] = []
    query = ''
    selectedIndex = 0
    private request: AbortController | null = null

    get menuWidth(): number {
        return Math.min(420, this.$vuetify.breakpoint.width - 32)
    }

    get showHiddenFiles(): boolean {
        const view = this.$store.state.gui.view
        return this.root === 'gcodes' ? view.gcodefiles.showHiddenFiles : view.configfiles.showHiddenFiles
    }

    get items(): string[] {
        return this.files
            .map((file) => file.path)
            .filter((path) => this.showHiddenFiles || !path.split('/').some((part) => part.startsWith('.')))
            .sort((a, b) => a.localeCompare(b))
    }

    /** Subsequence match: every query character in order; file name matches rank first. */
    get matches(): string[] {
        const query = this.query.trim().toLowerCase()
        if (!query) return this.items
        const matches = (text: string) => {
            let i = 0
            for (const char of text.toLowerCase()) if (char === query[i]) i++
            return i === query.length
        }
        const score = (path: string) => {
            const base = this.baseOf(path).toLowerCase()
            if (base.startsWith(query)) return 0
            if (base.includes(query)) return 1
            if (path.toLowerCase().includes(query)) return 2
            return 3
        }
        return this.items.filter(matches).sort((a, b) => score(a) - score(b))
    }

    get results(): string[] {
        return this.matches.slice(0, RESULT_LIMIT)
    }

    @Watch('query')
    resetSelection() {
        this.selectedIndex = 0
    }

    beforeDestroy() {
        this.request?.abort()
    }

    dirOf(path: string): string {
        const index = path.lastIndexOf('/')
        return index === -1 ? '' : path.slice(0, index + 1)
    }

    baseOf(path: string): string {
        return path.slice(path.lastIndexOf('/') + 1)
    }

    moveSelection(step: number) {
        const count = this.results.length
        if (!count) return
        this.selectedIndex = (this.selectedIndex + step + count) % count
        const list = this.$refs.list as Vue
        list.$el.children[this.selectedIndex]?.scrollIntoView({ block: 'nearest' })
    }

    async open() {
        this.request?.abort()
        const request = new AbortController()
        this.request = request
        this.visible = true
        this.loading = true
        this.files = []
        this.query = ''
        this.selectedIndex = 0
        this.$nextTick(() => (this.$refs.searchInput as HTMLElement | undefined)?.focus())
        try {
            const files = await listReadableFiles(this.$store.getters['socket/getUrl'], this.root, request.signal)
            if (!request.signal.aborted) this.files = files
        } catch {
            if (request.signal.aborted) return
            this.$toast.error(this.$t('Editor.FailedLoad', { filename: this.root }).toString())
            this.visible = false
        } finally {
            if (!request.signal.aborted) this.loading = false
        }
    }

    select(path?: string) {
        const file = this.files.find((file) => file.path === path)
        if (!file) return
        this.visible = false
        this.$emit('select', file)
    }
}
</script>

<style scoped>
.editor-tab__dir {
    opacity: 0.55;
}

.editor-tab-add {
    align-self: center;
    flex-shrink: 0;
    margin-left: 4px;
}

.editor-file-search__list {
    max-height: 360px;
    overflow-y: auto;
}
</style>
