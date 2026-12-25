// @vitest-environment jsdom
import { describe, expect, it, vi } from 'vitest'
import TheEditor from '@/components/TheEditor.vue'
import type { EditorFile, EditorTab } from '@/components/editor/editorFiles'

// The generic .vue shim does not expose class members to tsc.
interface EditorInstance {
    tabs: EditorTab[]
    dialogConfirmChange: boolean
    confirmationTabs: EditorTab[]
    requestRestart(): void
    confirmRestart(): Promise<boolean> | undefined
    cancelConfirmation(): void
    closeTab(key: string): void
    onInput(tab: EditorTab, content: string): void
    saveTab(tab: EditorTab): Promise<boolean>
    save(): void
    watchIncludeFiles(): void
    loadIncludeFiles(): Promise<EditorFile[] | null>
    showChanged(show: boolean): void
    activeKey: string
    activeTab: { changed: boolean } | null
    busy: boolean
    openSearchedFile(file: EditorFile): Promise<void>
    activateTab(key: string): void
    saveAll(service: string | null): Promise<boolean>
    $destroy(): void
}

function createEditor() {
    const store = {
        state: {
            editor: { fileroot: 'config', filename: 'printer.cfg', permissions: 'rw' },
            gui: { editor: {} },
            printer: {},
            server: {},
        },
        subscribeAction: vi.fn(),
        commit: vi.fn(),
        dispatch: vi.fn(),
    }
    const editor = new TheEditor({
        beforeCreate() {
            Object.assign(this, { $store: store })
        },
    }) as unknown as EditorInstance
    editor.tabs = ['printer.cfg', 'moonraker.conf'].map((filename) => ({
        key: 'config/' + filename,
        filename,
        fileroot: 'config',
        filepath: '',
        permissions: 'rw',
        sourcecode: 'unsaved',
        loadedHash: '',
        changed: true,
        openedFrom: null,
    }))
    editor.activeKey = 'config/printer.cfg'
    return { editor, store }
}

describe('Editor tabs', () => {
    it('activates the existing buffer from search without downloading it again', async () => {
        const { editor, store } = createEditor()
        await editor.openSearchedFile({ path: 'moonraker.conf', permissions: 'rw' })
        expect(store.commit).toHaveBeenCalledWith(
            'editor/restoreTab',
            expect.objectContaining({ filename: 'moonraker.conf', sourcecode: 'unsaved' })
        )
        expect(store.dispatch).not.toHaveBeenCalled()
        editor.$destroy()
    })

    it('coalesces config changes and cancels pending refreshes on close', () => {
        vi.useFakeTimers()
        try {
            const { editor, store } = createEditor()
            const unsubscribe = vi.fn()
            store.subscribeAction.mockReturnValue(unsubscribe)
            const refresh = vi.spyOn(editor, 'loadIncludeFiles').mockResolvedValue([])
            editor.watchIncludeFiles()
            const notify = store.subscribeAction.mock.calls[0][0]
            const created = (root: string) =>
                notify({
                    type: 'files/onFilelistChanged',
                    payload: { action: 'create_file', item: { root, path: 'new.cfg' } },
                })
            created('gcodes')
            vi.advanceTimersByTime(500)
            expect(refresh).not.toHaveBeenCalled()
            for (let i = 0; i < 20; i++) {
                created('config')
                vi.advanceTimersByTime(25)
            }
            expect(refresh).not.toHaveBeenCalled()
            vi.advanceTimersByTime(250)
            expect(refresh).toHaveBeenCalledTimes(1)
            created('config')
            editor.showChanged(false)
            vi.advanceTimersByTime(500)
            expect(refresh).toHaveBeenCalledTimes(1)
            expect(unsubscribe).toHaveBeenCalledOnce()
            editor.$destroy()
        } finally {
            vi.useRealTimers()
        }
    })

    it('saves only the active file for ordinary Save', () => {
        const { editor, store } = createEditor()
        editor.save()
        expect(store.dispatch).toHaveBeenCalledTimes(1)
        expect(store.dispatch).toHaveBeenCalledWith(
            'editor/saveFile',
            expect.objectContaining({
                target: expect.objectContaining({ filename: 'printer.cfg' }),
                restartServiceName: null,
            })
        )
        editor.$destroy()
    })

    it('never uploads a background draft until the restart is confirmed', async () => {
        const { editor, store } = createEditor()
        store.dispatch.mockResolvedValue(true)
        editor.requestRestart()
        expect(editor.dialogConfirmChange).toBe(true)
        expect(editor.confirmationTabs.map((tab) => tab.filename)).toEqual(['printer.cfg', 'moonraker.conf'])
        editor.cancelConfirmation()
        await editor.confirmRestart()
        expect(store.dispatch).not.toHaveBeenCalled()

        editor.requestRestart()
        await editor.confirmRestart()
        expect(
            store.dispatch.mock.calls.map(([, payload]) => [payload.target.filename, payload.restartServiceName])
        ).toEqual([
            ['moonraker.conf', null],
            ['printer.cfg', 'klipper'],
        ])
        editor.$destroy()
    })

    it('confirms even when only the background tab changed and stops on a failed upload', async () => {
        const { editor, store } = createEditor()
        editor.tabs[0].changed = false
        store.dispatch.mockResolvedValue(false)
        editor.requestRestart()
        expect(editor.confirmationTabs).toHaveLength(2)
        expect(store.dispatch).not.toHaveBeenCalled()
        expect(await editor.confirmRestart()).toBe(false)
        expect(store.dispatch).toHaveBeenCalledTimes(1)
        expect(store.dispatch).toHaveBeenCalledWith(
            'editor/saveFile',
            expect.objectContaining({ restartServiceName: null })
        )
        expect(editor.tabs[1].changed).toBe(true)
        editor.$destroy()
    })

    it('preserves direct restart with no other drafts and ignores middle-click on the last tab', () => {
        const { editor, store } = createEditor()
        editor.tabs.pop()
        editor.closeTab(editor.activeKey)
        expect(editor.tabs).toHaveLength(1)
        expect(store.dispatch).not.toHaveBeenCalled()
        editor.requestRestart()
        expect(editor.dialogConfirmChange).toBe(false)
        expect(store.dispatch).toHaveBeenCalledWith(
            'editor/saveFile',
            expect.objectContaining({ restartServiceName: 'klipper' })
        )
        editor.$destroy()
    })

    it('rejects edits and saves for a read-only tab', async () => {
        const { editor, store } = createEditor()
        const tab = editor.tabs[0]
        tab.permissions = 'r'
        tab.changed = false
        editor.onInput(tab, 'new content')
        expect(tab.sourcecode).toBe('unsaved')
        expect(tab.changed).toBe(false)
        expect(await editor.saveTab(tab)).toBe(false)
        expect(store.dispatch).not.toHaveBeenCalled()
        editor.$destroy()
    })

    it.each([null, 'klipper'])(
        'locks through the final upload and unlocks on failure (restart %s)',
        async (service) => {
            const { editor, store } = createEditor()
            let finish!: (saved: boolean) => void
            store.dispatch
                .mockResolvedValueOnce(true)
                .mockReturnValueOnce(new Promise<boolean>((resolve) => (finish = resolve)))
            const saving = editor.saveAll(service)
            await vi.waitFor(() => expect(store.dispatch).toHaveBeenCalledTimes(2))
            expect(editor.busy).toBe(true)
            editor.activateTab('config/moonraker.conf')
            expect(store.commit).not.toHaveBeenCalled()
            finish(false)
            expect(await saving).toBe(false)
            expect(editor.busy).toBe(false)
            expect(editor.activeTab?.changed).toBe(true)
            editor.$destroy()
        }
    )
})
