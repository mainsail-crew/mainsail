import type Vue from 'vue'
import type { ActionContext } from 'vuex'
import type { mutations } from '@/store/socket/mutations'
import type { SocketState } from '@/store/socket/types'
import type { RootState } from '@/store/types'

/*
 * Checks the types of `dispatch` and `commit` with `npm run type-check`. The functions are never called.
 * TypeScript reports an unused `@ts-expect-error`, if a wrong call is accepted.
 */

export const componentCalls = async ({ $store }: Vue): Promise<void> => {
    $store.dispatch('socket/addLoading', 'name')
    $store.dispatch('server/init')
    $store.dispatch('farm/p1/connect')
    $store.commit('files/resetUpload')
    const id: string = await $store.dispatch('gui/miscellaneous/store', { type: 'led', name: 'light' })
    window.console.log(id)

    // @ts-expect-error unknown action
    $store.dispatch('socket/unknown')
    // @ts-expect-error unknown action of a farm printer
    $store.dispatch('farm/p1/unknown')
    // @ts-expect-error wrong payload
    $store.dispatch('socket/addLoading', 1)
    // @ts-expect-error missing payload
    $store.dispatch('socket/addLoading')
    // @ts-expect-error payload for an action without a payload
    $store.dispatch('server/init', 'payload')
    // @ts-expect-error unknown mutation
    $store.commit('files/unknown')
    // @ts-expect-error wrong payload
    $store.commit('socket/addLoading', 1)
    // @ts-expect-error wrong return type
    const wrongId: number = await $store.dispatch('gui/miscellaneous/store', { type: 'led', name: 'light' })
    window.console.log(wrongId)
}

export const actionCalls = ({ commit, dispatch }: ActionContext<SocketState, RootState, typeof mutations>): void => {
    commit('addLoading', 'name')
    commit('files/resetUpload', undefined, { root: true })
    dispatch('server/init', undefined, { root: true })
    // local calls of dispatch are not typed
    dispatch('unknown', 1)

    // @ts-expect-error unknown mutation
    commit('unknown')
    // @ts-expect-error wrong payload
    commit('addLoading', 1)
    // @ts-expect-error missing `{ root: true }`
    commit('files/resetUpload')
    // @ts-expect-error unknown mutation
    commit('files/unknown', undefined, { root: true })
    // @ts-expect-error unknown action
    dispatch('server/unknown', undefined, { root: true })
    // @ts-expect-error wrong payload
    dispatch('socket/addLoading', 1, { root: true })
}
