import { GetterTree } from 'vuex'
import { ServerTimelapseState } from '@/store/server/timelapse/types'
import { RootState } from '@/store/types'

export const getters = {
    isRendering: (state): boolean => state.rendering.status === 'running',
} satisfies GetterTree<ServerTimelapseState, RootState>
