import { GetterTree } from 'vuex'
import { ServerAuthorizationState } from '@/store/server/authorization/types'
import { RootState } from '@/store/types'

export const getters = {
    // also checks the current login, so the prompt doesn't stay open after a login without a page reload
    isLoginPromptVisible: (state, _getters, _rootState, rootGetters): boolean =>
        state.loginBecameRequired && rootGetters['socket/isLoginRequired'],
} satisfies GetterTree<ServerAuthorizationState, RootState>
