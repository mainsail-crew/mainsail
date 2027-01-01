import { GetterTree } from 'vuex'
import { ServerAnnouncementsState, ServerAnnouncementsStateEntry } from './types'
import { RootState } from '@/store/types'

export const getters = {
    activeAnnouncements: (state): ServerAnnouncementsStateEntry[] => {
        return state.entries.filter((entry) => !entry.dismissed)
    },
} satisfies GetterTree<ServerAnnouncementsState, RootState>
