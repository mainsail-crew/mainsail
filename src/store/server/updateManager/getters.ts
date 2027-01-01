import { GetterTree } from 'vuex'
import { ServerUpdateManagerState, ServerUpdateManagerStateSoftware } from '@/store/server/updateManager/types'
import { caseInsensitiveSort } from '@/plugins/helpers'
import { RootState } from '@/store/types'
import { hasUpdate } from '@/store/server/updateManager/helpers'

export const getters = {
    /** All software updaters, sorted case-insensitively by name */
    sortedSoftware(state): ServerUpdateManagerStateSoftware[] {
        return caseInsensitiveSort([...state.software], 'name')
    },

    /** All software updaters with an available update, sorted case-insensitively by name */
    updatableSoftware(_, getters): ServerUpdateManagerStateSoftware[] {
        return (getters.sortedSoftware as ServerUpdateManagerStateSoftware[]).filter(hasUpdate)
    },

    hasSystemUpdater(state): boolean {
        return state.system !== null
    },
} satisfies GetterTree<ServerUpdateManagerState, RootState>
