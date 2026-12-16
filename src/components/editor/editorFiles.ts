import axios from 'axios'
import { getExtension } from '@/store/files/helpers'

export interface EditorTab {
    key: string
    fileroot: string
    filepath: string
    filename: string
    permissions: string
    sourcecode: string
    loadedHash: string
    changed: boolean
    /** tab that opened this one, focused again when this tab is closed */
    openedFrom: string | null
}

export interface EditorFile {
    path: string
    permissions: string
    size?: number
}

export const EDITOR_REQUEST_TIMEOUT = 30_000

// Backups, rotated logs and extensionless includes can all be valid text.
const excludedExtensions = new Set([
    '.png',
    '.jpg',
    '.jpeg',
    '.gif',
    '.bmp',
    '.tif',
    '.tiff',
    '.svg',
    '.webp',
    '.bgcode',
    '.ufp',
    '.zip',
    '.gz',
    '.bz2',
    '.xz',
    '.7z',
    '.tar',
    '.3mf',
])

export async function listReadableFiles(url: string, root: string, signal?: AbortSignal): Promise<EditorFile[]> {
    const response = await axios.get<{ result: EditorFile[] }>(url + '/server/files/list', {
        params: { root },
        timeout: EDITOR_REQUEST_TIMEOUT,
        signal,
    })
    return response.data.result.filter(
        (file) => file.permissions.includes('r') && !excludedExtensions.has(getExtension(file.path))
    )
}
