<template>
    <div class="editor-tabs">
        <div
            ref="tabbar"
            class="editor-tabbar"
            :class="{ 'editor-tabbar--scrolled': scrolled }"
            role="tablist"
            @scroll="onScroll">
            <div
                v-for="tab in tabs"
                :key="tab.key"
                class="editor-tab"
                :class="{ 'editor-tab--active': tab.key === activeKey }"
                :title="tabTitle(tab)"
                role="tab"
                :tabindex="tab.key === activeKey ? 0 : -1"
                :aria-selected="tab.key === activeKey"
                @keydown.left.self.prevent="moveTab(-1)"
                @keydown.right.self.prevent="moveTab(1)"
                @click="$emit('activate', tab.key)"
                @keydown.enter.self.prevent="$emit('activate', tab.key)"
                @mousedown.middle.prevent="$emit('close', tab.key)">
                <v-icon v-if="!tab.permissions.includes('w')" small class="mr-1">{{ mdiLock }}</v-icon>
                <span class="editor-tab__label">
                    <span v-if="tabDirectory(tab)" class="editor-tab__dir">{{ tabDirectory(tab) }}/</span>
                    {{ tab.filename }}
                </span>
                <span v-if="tab.changed && tab.permissions.includes('w')" class="editor-tab__dirty">●</span>
                <button
                    v-if="tabs.length > 1"
                    type="button"
                    class="editor-tab__close"
                    :title="$t('Editor.CloseTab').toString()"
                    :aria-label="$t('Editor.CloseTab').toString()"
                    @click.stop="$emit('close', tab.key)">
                    <v-icon size="18">{{ mdiClose }}</v-icon>
                </button>
            </div>
        </div>
        <editor-file-picker
            :key="root"
            :root="root"
            :open-paths="openPaths"
            :disabled="disabled"
            @select="$emit('select', $event)" />
    </div>
</template>

<script lang="ts">
import { Component, Prop, Vue, Watch } from 'vue-property-decorator'
import { mdiClose, mdiLock } from '@mdi/js'
import EditorFilePicker from '@/components/editor/EditorFilePicker.vue'
import type { EditorTab } from '@/components/editor/editorFiles'

@Component({ components: { EditorFilePicker } })
export default class EditorTabBar extends Vue {
    @Prop({ type: Array, required: true }) declare readonly tabs: EditorTab[]
    @Prop({ type: String, default: null }) declare readonly activeKey: string | null
    @Prop({ type: String, required: true }) declare readonly root: string
    @Prop({ type: Boolean, default: false }) declare readonly disabled: boolean

    mdiClose = mdiClose
    mdiLock = mdiLock
    scrolled = false

    get openPaths(): string[] {
        return this.tabs.map((tab) => tab.key.slice(this.root.length + 1))
    }

    @Watch('$vuetify.breakpoint.width')
    @Watch('activeKey')
    scrollToActiveTab() {
        this.$nextTick(() => this.activeElement()?.scrollIntoView({ block: 'nearest', inline: 'nearest' }))
    }

    onScroll(event: Event) {
        this.scrolled = (event.target as HTMLElement).scrollLeft > 0
    }

    activeElement(): HTMLElement | undefined {
        const tabbar = this.$refs.tabbar as HTMLElement | undefined
        return tabbar?.querySelector<HTMLElement>('[aria-selected="true"]') ?? undefined
    }

    /** Folder of the tab, shown only to tell apart open files with the same name. */
    tabDirectory(tab: EditorTab): string {
        const duplicate = this.tabs.some((other) => other !== tab && other.filename === tab.filename)
        return duplicate ? tab.filepath || tab.fileroot : ''
    }

    tabTitle(tab: EditorTab): string {
        const path = tab.filepath ? `${tab.filepath}/${tab.filename}` : tab.filename
        if (!tab.permissions.includes('w')) return `${path} (${this.$t('Editor.FileReadOnly')})`
        return path
    }

    moveTab(step: number) {
        const index = this.tabs.findIndex((tab) => tab.key === this.activeKey)
        if (index < 0 || this.disabled) return
        const next = this.tabs[(index + step + this.tabs.length) % this.tabs.length]
        this.$emit('activate', next.key, false)
        this.$nextTick(() => this.activeElement()?.focus())
    }
}
</script>

<style scoped>
.editor-tabs {
    display: flex;
    align-items: stretch;
    align-self: stretch;
    margin-left: 6px;
    border-left: 1px solid rgba(128, 128, 128, 0.3);
    flex: 1 1 auto;
    min-width: 0;
}

.editor-tabbar {
    display: flex;
    align-items: stretch;
    flex: 0 1 auto;
    min-width: 0;
    overflow-x: auto;
    overflow-y: hidden;
    scrollbar-width: none;
}

.editor-tabbar--scrolled {
    mask-image: linear-gradient(to right, transparent, black 14px);
}

.editor-tabbar::-webkit-scrollbar {
    display: none;
}

.editor-tab {
    position: relative;
    display: flex;
    align-items: center;
    flex-shrink: 0;
    max-width: min(320px, 100%);
    padding: 0 6px 0 14px;
    font-size: 1rem;
    cursor: pointer;
    opacity: 0.55;
    border-bottom: 3px solid transparent;
    border-top: 3px solid transparent;
    user-select: none;
    white-space: nowrap;
}

.editor-tab:hover {
    opacity: 0.9;
}

.editor-tab--active {
    opacity: 1;
    border-top-color: var(--v-primary-base, #2196f3);
}

.editor-tab--active::before {
    content: '';
    position: absolute;
    inset: -3px 0 -3px 0;
    background: var(--v-primary-base, #2196f3);
    opacity: 0.12;
    pointer-events: none;
}

.editor-tab__dir {
    opacity: 0.55;
}

/* flex drops the template whitespace between the folder and the file name */
.editor-tab__label {
    display: flex;
    overflow: hidden;
    white-space: nowrap;
}

.editor-tab__dirty {
    margin-left: 6px;
    font-size: 0.75rem;
}

/* a plain button: the panel toolbar stretches every v-btn to its full height */
.editor-tab__close {
    display: flex;
    align-items: center;
    justify-content: center;
    flex-shrink: 0;
    width: 24px;
    height: 24px;
    margin-left: 6px;
    border-radius: 50%;
    color: inherit;
}

.editor-tab__close:hover {
    background: rgba(255, 255, 255, 0.12);
}

html.theme--light .editor-tab__close:hover {
    background: rgba(0, 0, 0, 0.08);
}
</style>
