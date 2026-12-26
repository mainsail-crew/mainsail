import { NAMESPACE_NOT_FOUND } from '@/types/moonraker'
import type { RPCParams, RPCResult } from '@/types/moonraker'
import { MoonrakerError } from './moonrakerError'

type JsonObject = Record<string, unknown>

const isJsonObject = (value: unknown): value is JsonObject =>
    typeof value === 'object' && value !== null && !Array.isArray(value)

/** Moonraker handles dots in a key as separators of nested fields */
const toPath = (key: string | string[]): string[] => (typeof key === 'string' ? key.split('.') : key)

/** Database of a single mock, so saved values survive a page reload, but don't affect other tests. */
export class MoonrakerDatabase {
    /** The namespaces exist, so Mainsail doesn't handle the printer as a new installation */
    private readonly namespaces: Record<string, JsonObject> = {
        mainsail: { initVersion: '2.20.0' },
        maintenance: {},
        history_notes: {},
    }

    list(): RPCResult<'server.database.list'> {
        return { namespaces: Object.keys(this.namespaces), backups: [] }
    }

    getItem({ namespace, key }: RPCParams<'server.database.get_item'>): RPCResult<'server.database.get_item'> {
        if (key === undefined) return { namespace, key: null, value: this.getNamespace(namespace) }

        const { parent, name } = this.findItem(namespace, key)
        return { namespace, key, value: parent[name] }
    }

    postItem(item: RPCParams<'server.database.post_item'>): RPCResult<'server.database.post_item'> {
        const path = toPath(item.key)
        const name = path.pop() ?? ''

        let parent = (this.namespaces[item.namespace] ??= {})
        for (const part of path) {
            const child = parent[part]
            const next = isJsonObject(child) ? child : {}
            parent[part] = next
            parent = next
        }
        parent[name] = item.value

        return item
    }

    deleteItem({ namespace, key }: RPCParams<'server.database.delete_item'>): RPCResult<'server.database.delete_item'> {
        const { parent, name } = this.findItem(namespace, key)
        const value = parent[name]
        delete parent[name]
        if (Object.keys(this.namespaces[namespace]).length === 0) delete this.namespaces[namespace]

        return { namespace, key, value }
    }

    private getNamespace(namespace: string): JsonObject {
        if (!(namespace in this.namespaces))
            throw new MoonrakerError(NAMESPACE_NOT_FOUND, `Namespace ${namespace} not found`)

        return this.namespaces[namespace]
    }

    private findItem(namespace: string, key: string | string[]): { parent: JsonObject; name: string } {
        const path = toPath(key)
        const name = path.pop() ?? ''

        let parent: unknown = this.getNamespace(namespace)
        for (const part of path) parent = isJsonObject(parent) ? parent[part] : undefined

        if (!isJsonObject(parent) || !(name in parent))
            throw new MoonrakerError(NAMESPACE_NOT_FOUND, `Key ${key} in namespace ${namespace} not found`)

        return { parent, name }
    }
}
