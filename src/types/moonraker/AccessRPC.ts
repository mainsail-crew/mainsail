import type { MoonrakerAuthSource } from '@/store/socket/types'

/**
 * Authorization RPC Interface (user management)
 *
 * Login, logout, token refresh and the oneshot token are sent over HTTP, because they are needed
 * before the websocket is connected. Their types are in `@/store/socket/types`.
 *
 * @see https://moonraker.readthedocs.io/en/latest/external_api/authorization/
 */
export interface AccessRPC {
    /**
     * Get the user of this connection.
     * Trusted clients without a login get the reserved user `_TRUSTED_USER_`.
     */
    'access.get_user': () => Promise<AccessUser | AccessNoUser>

    /**
     * Create a local user.
     * The response contains tokens for the new user, but the connection keeps its current user.
     */
    'access.post_user': (params: AccessPostUserParams) => Promise<{
        /** The name of the created user */
        username: string
        /** Access token (JWT) of the new user. Expires after 1 hour */
        token: string
        /** Token to generate new access tokens */
        refresh_token: string
        /** The authentication source of the user */
        source: MoonrakerAuthSource
        action: 'user_created'
    }>

    /**
     * Delete a user.
     * Moonraker rejects the request for the user of this connection.
     */
    'access.delete_user': (params: {
        /** The name of the user to delete */
        username: string
    }) => Promise<{
        /** The name of the deleted user */
        username: string
        action: 'user_deleted'
    }>

    /** List all users. The internal API key user is not included. */
    'access.users.list': () => Promise<{
        users: AccessUser[]
    }>

    /**
     * Change the password of the user of this connection.
     * It is not possible to change the password of other users or of LDAP users.
     */
    'access.user.password': (params: {
        /** The current password */
        password: string
        /** The new password */
        new_password: string
    }) => Promise<{
        /** The name of the user whose password was changed */
        username: string
        action: 'user_password_reset'
    }>

    /**
     * Get the API key.
     * Moonraker also returns the key if `enable_api_key` is off, but doesn't accept it for requests.
     */
    'access.get_api_key': () => Promise<string>

    /** Create a new API key and return it. The old key stops working immediately. */
    'access.post_api_key': () => Promise<string>
}

/** User Info */
export interface AccessUser {
    /** The name of the user */
    username: string
    /** The source that must be used to authenticate the user */
    source: MoonrakerAuthSource
    /** The creation date in unix time (seconds) */
    created_on: number
}

/** Result of `access.get_user`, if the connection has no user */
export interface AccessNoUser {
    username: null
    source: null
    created_on: null
}

/**
 * Payload of `notify_user_created`, `notify_user_deleted` and `notify_user_logged_out`.
 * Moonraker sends them to all clients.
 */
export interface AccessUserNotification {
    username: string
}

export interface AccessPostUserParams {
    /** The name of the new user */
    username: string
    /** The password of the new user */
    password: string
    /**
     * Not documented. Without it, Moonraker uses the configured `default_source` and rejects the request
     * if that is `ldap`, because LDAP users can only be created by their first login.
     */
    source: 'moonraker'
}
