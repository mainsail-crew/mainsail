import { GetterTree } from 'vuex'
import { SocketState } from '@/store/socket/types'
import { RootState } from '@/store/types'

export const getters = {
    getUrl: (state) => {
        const port = state.port !== 80 ? ':' + state.port : ''
        let path = '/' + state.path.replace(/^\/|\/$/g, '')

        // remove last / in path
        if (path.endsWith('/')) path = path.slice(0, -1)

        return `//${state.hostname}${port}${path}`
    },

    getHostUrl: (state) => {
        const protocol = state.protocol === 'wss' ? 'https' : 'http'

        return `${protocol}://${state.hostname}/`
    },

    getWebsocketUrl: (state, getters) => {
        return state.protocol + ':' + getters['getUrl'] + '/websocket'
    },

    isAuthenticated: (state) => state.accessToken !== null || state.isTrustedClient,

    // false until /access/info was loaded, so the login dialog doesn't flash up while connecting
    isLoginRequired: (state) =>
        state.authInfoLoaded && (state.loginRequired || !state.isTrustedClient) && state.accessToken === null,
} satisfies GetterTree<SocketState, RootState>
