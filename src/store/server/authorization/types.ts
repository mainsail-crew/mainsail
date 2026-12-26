import type { AccessUser } from '@/types/moonraker/AccessRPC'

export interface ServerAuthorizationState {
    users: AccessUser[]
    /** The user of this connection */
    currentUsername: string | null
}
