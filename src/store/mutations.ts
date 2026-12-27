import Vue from 'vue'
import { MutationTree } from 'vuex'
import { ConfigJsonInstance, RootState } from './types'

export const mutations = {
    setNaviDrawer(state, payload: boolean | null) {
        Vue.set(state, 'naviDrawer', payload)
        localStorage.setItem('naviDrawer', String(payload))
    },

    setInstancesDB(state, payload: RootState['instancesDB']) {
        Vue.set(state, 'instancesDB', payload)
    },

    setConfigInstances(state, payload: ConfigJsonInstance[]) {
        Vue.set(state, 'configInstances', payload)
    },
} satisfies MutationTree<RootState>
