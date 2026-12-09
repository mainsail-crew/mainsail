import { getDefaultState } from '@/store/server/timelapse'
import type { TimelapseSettings } from '@/types/moonraker/TimelapseRPC'

export const timelapseSettings = (overrides: Partial<TimelapseSettings> = {}): TimelapseSettings => ({
    ...getDefaultState().settings,
    camera: 'cam1',
    snapshoturl: 'http://localhost/webcam/?action=snapshot',
    ...overrides,
})
