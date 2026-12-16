// @vitest-environment jsdom
import { describe, expect, it, vi } from 'vitest'
import axios from 'axios'
import EditorFilePicker from '@/components/editor/EditorFilePicker.vue'
import { EditorFile, listReadableFiles } from '@/components/editor/editorFiles'

describe('Editor file picker', () => {
    it('keeps backups, rotated logs and extensionless includes while excluding known binary formats', async () => {
        const readable = [
            'tool.CFG',
            'a/b.conf',
            'job.gcode',
            '.theme/custom.css',
            'printer.cfg.bak',
            'klippy.log.2026-12-15',
            'macros.d/start',
        ]
        const excluded = [
            'logo.png',
            'file.BGCODE',
            'archive.zip',
            'job.ufp',
            'images/icon.JPEG',
            'photo.svg',
            'logs.tar.gz',
        ]
        const files = [...readable, ...excluded].map((path) => ({ path, permissions: 'r' }))
        files.push({ path: 'private.cfg', permissions: 'w' })
        const get = vi.spyOn(axios, 'get').mockResolvedValue({ data: { result: files } })
        try {
            const result = await listReadableFiles('', 'config')
            expect(result.map((file) => file.path)).toEqual(readable)
        } finally {
            get.mockRestore()
        }
    })

    it.each(['config', 'gcodes'])(
        'uses the %s hidden-files preference and searches beyond the first 50 results',
        (root) => {
            const view = { configfiles: { showHiddenFiles: true }, gcodefiles: { showHiddenFiles: false } }
            const picker = new EditorFilePicker({
                propsData: { root, openPaths: [] },
                beforeCreate() {
                    Object.assign(this, { $store: { state: { gui: { view } } } })
                },
            }) as unknown as {
                files: EditorFile[]
                query: string
                results: string[]
                matches: string[]
                $destroy(): void
            }
            picker.files = [
                ...Array.from({ length: 60 }, (_, i) => ({ path: 'file' + i + '.cfg', permissions: 'rw' })),
                { path: '.theme/custom.css', permissions: 'rw' },
            ]
            expect(picker.matches).toHaveLength(root === 'config' ? 61 : 60)
            expect(picker.results).toHaveLength(50)
            picker.query = 'file59'
            expect(picker.results).toEqual(['file59.cfg'])
            picker.$destroy()
        }
    )
})
