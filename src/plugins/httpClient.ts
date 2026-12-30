import axios, { AxiosInstance, AxiosRequestConfig, AxiosResponse, CancelTokenSource, isAxiosError } from 'axios'
import { Store } from 'vuex'
import _Vue from 'vue'
import { RootState } from '@/store/types'

/** Endpoints that work without a login. They never get an Authorization header and never trigger a token refresh. */
const PUBLIC_AUTH_ENDPOINTS = ['/access/login', '/access/refresh_jwt', '/access/info']

const isPublicAuthEndpoint = (url?: string): boolean =>
    PUBLIC_AUTH_ENDPOINTS.some((endpoint) => url?.split('?')[0].endsWith(endpoint))

/**
 * Moonraker rejects an invalid or expired refresh token with 401. All other errors (network error, 502 of the web
 * server, ...) say nothing about the token, so they must not end the session.
 */
export const isRefreshTokenRejected = (error: unknown): boolean => isAxiosError(error) && error.response?.status === 401

/** `skipSession`: don't use (or refresh) the session of the current printer, e.g. for requests to other printers */
export type HttpRequestConfig<D = unknown> = AxiosRequestConfig<D> & { skipSession?: boolean }

type RetryableRequestConfig = HttpRequestConfig & { _retry?: boolean }

/**
 * HTTP client for the Moonraker API.
 *
 * - prefixes relative URLs with the current Moonraker URL, and `//host/...` URLs with the protocol
 * - adds the access token as Bearer token
 * - unwraps the Moonraker `{ result: ... }` envelope
 * - refreshes an expired access token once and repeats the request
 */
export class HttpClient {
    private readonly instance: AxiosInstance
    private readonly store: Store<RootState>
    private refreshPromise: Promise<string> | null = null

    constructor(options: HttpClientPluginOptions) {
        this.store = options.store
        this.instance = axios.create()

        this.instance.interceptors.request.use((config) => {
            const token = this.store.state.socket?.accessToken
            const { skipSession } = config as HttpRequestConfig
            if (token && !skipSession && !isPublicAuthEndpoint(config.url)) {
                config.headers.set('Authorization', `Bearer ${token}`)
            }

            if (config.url && !/^https?:/.test(config.url)) {
                const protocol = this.store.state.socket?.protocol === 'wss' ? 'https' : 'http'
                const baseUrl = config.url.startsWith('//') ? '' : this.store.getters['socket/getUrl']
                config.url = protocol + ':' + baseUrl + config.url
            }

            return config
        })

        this.instance.interceptors.response.use(
            (response) => {
                if (response.data?.result !== undefined) response.data = response.data.result

                return response
            },
            (error) => this.onResponseError(error)
        )
    }

    private async onResponseError(error: unknown): Promise<AxiosResponse> {
        if (!isAxiosError(error) || error.response?.status !== 401 || !error.config) throw error

        const request = error.config as RetryableRequestConfig
        if (request._retry || request.skipSession || isPublicAuthEndpoint(request.url)) throw error

        // without a refresh token, there is nothing to refresh
        const refreshToken = this.store.state.socket?.refreshToken ?? _Vue.$refreshTokenStorage?.getRefreshToken()
        if (!refreshToken) throw error

        request._retry = true

        let token: string
        try {
            token = await this.refreshAccessToken()
        } catch (refreshError) {
            if (!isRefreshTokenRejected(refreshError)) throw refreshError

            this.store.commit('socket/clearAuth')
            _Vue.$refreshTokenStorage?.remove()
            throw error
        }

        request.headers = { ...(request.headers ?? {}), Authorization: `Bearer ${token}` }
        return this.instance(request)
    }

    /** Refreshes the access token. Parallel calls share one refresh request. */
    private refreshAccessToken(): Promise<string> {
        if (!this.refreshPromise) {
            this.refreshPromise = this.store
                .dispatch('socket/refreshAccessToken')
                .then(() => this.store.state.socket?.accessToken ?? '')
                .finally(() => {
                    this.refreshPromise = null
                })
        }

        return this.refreshPromise
    }

    get<T = unknown>(url: string, config?: HttpRequestConfig): Promise<AxiosResponse<T>> {
        return this.instance.get<T>(url, config)
    }

    post<T = unknown, D = unknown>(url: string, data?: D, config?: AxiosRequestConfig<D>): Promise<AxiosResponse<T>> {
        return this.instance.post<T, AxiosResponse<T>, D>(url, data, config)
    }

    put<T = unknown, D = unknown>(url: string, data?: D, config?: AxiosRequestConfig<D>): Promise<AxiosResponse<T>> {
        return this.instance.put<T, AxiosResponse<T>, D>(url, data, config)
    }

    delete<T = unknown>(url: string, config?: AxiosRequestConfig): Promise<AxiosResponse<T>> {
        return this.instance.delete<T>(url, config)
    }

    createCancelToken(): CancelTokenSource {
        return axios.CancelToken.source()
    }

    isCancel(error: unknown): boolean {
        return axios.isCancel(error)
    }
}

export function HttpClientPlugin(Vue: typeof _Vue, options: HttpClientPluginOptions): void {
    const httpClient = new HttpClient(options)
    Vue.prototype.$http = httpClient
    Vue.$http = httpClient
}

export interface HttpClientPluginOptions {
    store: Store<RootState>
}

declare module 'vue/types/vue' {
    interface Vue {
        $http: HttpClient
    }
    interface VueConstructor {
        $http: HttpClient
    }
}
