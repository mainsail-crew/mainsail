import type { AccessUser } from '@/types/moonraker/AccessRPC'

export interface ServerAuthorizationState {
    users: AccessUser[]
    /** The user of this connection */
    currentUsername: string | null
    /** The last user that was created by this client */
    createdUsername: string | null
    /** true if a user created by this client made Moonraker require a login */
    loginBecameRequired: boolean
}
