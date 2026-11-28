import { GetterTree } from 'vuex'
import { ServerTimelapseState } from '@/store/server/timelapse/types'
import { RootState } from '@/store/types'

export const getters: GetterTree<ServerTimelapseState, RootState> = {
    isRendering: (state): boolean => state.rendering.status === 'running',
}
