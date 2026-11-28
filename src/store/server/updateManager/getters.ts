import { GetterTree } from 'vuex'
import { ServerUpdateManagerState, ServerUpdateManagerStateGuiList } from '@/store/server/updateManager/types'
import { caseInsensitiveSort } from '@/plugins/helpers'
import { RootState } from '@/store/types'
import type { UpdateManagerSoftwareType } from '@/types/moonraker/UpdateManagerRPC'

/** Updaters with commits, all other updaters are release based */
const GIT_TYPES: UpdateManagerSoftwareType[] = ['git_repo', 'zip']

export const getters: GetterTree<ServerUpdateManagerState, RootState> = {
    updaterList(state): ServerUpdateManagerStateGuiList[] {
        const list = state.software.map((software): ServerUpdateManagerStateGuiList => ({
            name: software.name,
            type: GIT_TYPES.includes(software.configured_type) ? 'git' : 'web',
            data: software,
        }))

        return caseInsensitiveSort(list, 'name')
    },

    hasSystemUpdater(state): boolean {
        return state.system !== null
    },
}
