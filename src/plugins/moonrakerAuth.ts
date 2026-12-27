import Vue from 'vue'
import { isAxiosError } from 'axios'
import type { MoonrakerAuthInfo } from '@/store/socket/types'

/** What /access/info means for a Moonraker without [authorization]: every client is trusted. */
const NO_AUTHORIZATION: MoonrakerAuthInfo = {
    available_sources: ['moonraker'],
    default_source: 'moonraker',
    login_required: false,
    trusted: true,
}

/** A client has to log in, if Moonraker forces a login or doesn't trust the client. */
export const isLoginNeeded = (authInfo: MoonrakerAuthInfo): boolean => authInfo.login_required || !authInfo.trusted

/**
 * Loads the authorization status of this client. Throws if Moonraker is not reachable.
 * @param baseUrl - `//host:port/path` of Moonraker. Default: the current printer
 */
export const requestAuthInfo = async (baseUrl = ''): Promise<MoonrakerAuthInfo> => {
    try {
        const response = await Vue.$http.get<MoonrakerAuthInfo>(`${baseUrl}/access/info`)

        // a web server that doesn't forward /access to Moonraker answers with the index.html
        if (typeof response.data?.trusted !== 'boolean') throw new Error('Invalid response of /access/info')

        return response.data
    } catch (error) {
        // Moonraker without [authorization] has no /access endpoints
        if (!isAxiosError(error) || error.response?.status !== 404) throw error

        return NO_AUTHORIZATION
    }
}
