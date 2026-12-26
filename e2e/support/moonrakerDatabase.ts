import { NAMESPACE_NOT_FOUND } from '@/types/moonraker'
import type { RPCParams, RPCResult } from '@/types/moonraker'
import { MoonrakerError } from './moonrakerError'

type JsonObject = Record<string, unknown>

const isJsonObject = (value: unknown): value is JsonObject =>
    typeof value === 'object' && value !== null && !Array.isArray(value)

/** Returns a nested object, or undefined if the field is missing or has another type */
const getChild = (parent: JsonObject, name: string): JsonObject | undefined => {
    const child = Object.hasOwn(parent, name) ? parent[name] : undefined
    return isJsonObject(child) ? child : undefined
}

/** Splits a key into the path of the parent and the name of the field. Moonraker separates nested fields with dots. */
const splitKey = (key: string | string[]): { path: string[]; name: string } => {
    const parts = typeof key === 'string' ? key.split('.') : key
    return { path: parts.slice(0, -1), name: parts.at(-1) ?? '' }
}

/**
 * Database of a single mock, so saved values survive a page reload, but don't affect other tests.
 * Values are copied, so later changes don't affect the objects of a test.
 */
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
        if (key === undefined) return { namespace, key: null, value: structuredClone(this.getNamespace(namespace)) }

        const { parent, name } = this.findItem(namespace, key)
        return { namespace, key, value: structuredClone(parent[name]) }
    }

    postItem(item: RPCParams<'server.database.post_item'>): RPCResult<'server.database.post_item'> {
        const { path, name } = splitKey(item.key)

        let parent: JsonObject = this.namespaces
        for (const part of [item.namespace, ...path]) {
            const child = getChild(parent, part) ?? {}
            parent[part] = child
            parent = child
        }
        parent[name] = structuredClone(item.value)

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
        const values = getChild(this.namespaces, namespace)
        if (!values) throw new MoonrakerError(NAMESPACE_NOT_FOUND, `Namespace ${namespace} not found`)

        return values
    }

    private findItem(namespace: string, key: string | string[]): { parent: JsonObject; name: string } {
        const { path, name } = splitKey(key)

        let parent: JsonObject | undefined = this.getNamespace(namespace)
        for (const part of path) parent = parent && getChild(parent, part)

        if (!parent || !Object.hasOwn(parent, name))
            throw new MoonrakerError(NAMESPACE_NOT_FOUND, `Key ${key} in namespace ${namespace} not found`)

        return { parent, name }
    }
}
