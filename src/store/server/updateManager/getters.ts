import { GetterTree } from 'vuex'
import { ServerUpdateManagerState, ServerUpdateManagerStateGuiList } from '@/store/server/updateManager/types'
import { caseInsensitiveSort } from '@/plugins/helpers'
import { RootState } from '@/store/types'

export const getters: GetterTree<ServerUpdateManagerState, RootState> = {
    updaterList(state): ServerUpdateManagerStateGuiList[] {
        const list = state.software.map((software): ServerUpdateManagerStateGuiList => ({
            name: software.name,
            type: software.configured_type === 'git_repo' ? 'git' : 'web',
            data: software,
        }))

        return caseInsensitiveSort(list, 'name')
    },

    hasSystemUpdater(state): boolean {
        return state.system !== null
    },
}
