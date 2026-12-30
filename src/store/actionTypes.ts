import type { actions as root } from '@/store/actions'
import type { actions as editor } from '@/store/editor/actions'
import type { actions as farm } from '@/store/farm/actions'
import type { actions as farmPrinter } from '@/store/farm/printer/actions'
import type { actions as files } from '@/store/files/actions'
import type { actions as gcodeviewer } from '@/store/gcodeviewer/actions'
import type { actions as gui } from '@/store/gui/actions'
import type { actions as guiConsole } from '@/store/gui/console/actions'
import type { actions as guiGcodehistory } from '@/store/gui/gcodehistory/actions'
import type { actions as guiHeightmap } from '@/store/gui/heightmap/actions'
import type { actions as guiMacros } from '@/store/gui/macros/actions'
import type { actions as guiMaintenance } from '@/store/gui/maintenance/actions'
import type { actions as guiMiscellaneous } from '@/store/gui/miscellaneous/actions'
import type { actions as guiNavigation } from '@/store/gui/navigation/actions'
import type { actions as guiNotifications } from '@/store/gui/notifications/actions'
import type { actions as guiPresets } from '@/store/gui/presets/actions'
import type { actions as guiRemoteprinters } from '@/store/gui/remoteprinters/actions'
import type { actions as guiWebcams } from '@/store/gui/webcams/actions'
import type { actions as printer } from '@/store/printer/actions'
import type { actions as printerTempHistory } from '@/store/printer/tempHistory/actions'
import type { actions as server } from '@/store/server/actions'
import type { actions as serverAnnouncements } from '@/store/server/announcements/actions'
import type { actions as serverAuthorization } from '@/store/server/authorization/actions'
import type { actions as serverHistory } from '@/store/server/history/actions'
import type { actions as serverJobQueue } from '@/store/server/jobQueue/actions'
import type { actions as serverPower } from '@/store/server/power/actions'
import type { actions as serverSensor } from '@/store/server/sensor/actions'
import type { actions as serverSpoolman } from '@/store/server/spoolman/actions'
import type { actions as serverTimelapse } from '@/store/server/timelapse/actions'
import type { actions as serverUpdateManager } from '@/store/server/updateManager/actions'
import type { actions as socket } from '@/store/socket/actions'

/** Adds the namespace of the module to the names of its actions */
type ModuleActions<T, Namespace extends string = ''> = {
    readonly [K in keyof T & string as `${Namespace}${K}`]: T[K]
}

/**
 * All actions of the store, e.g. for `$store.dispatch('printer/init')`.
 * Add new store modules here, otherwise their actions are unknown to TypeScript.
 */
export type RootActions = ModuleActions<typeof root> &
    ModuleActions<typeof editor, 'editor/'> &
    ModuleActions<typeof farm, 'farm/'> &
    ModuleActions<typeof farmPrinter, `farm/${string}/`> &
    ModuleActions<typeof files, 'files/'> &
    ModuleActions<typeof gcodeviewer, 'gcodeviewer/'> &
    ModuleActions<typeof gui, 'gui/'> &
    ModuleActions<typeof guiConsole, 'gui/console/'> &
    ModuleActions<typeof guiGcodehistory, 'gui/gcodehistory/'> &
    ModuleActions<typeof guiHeightmap, 'gui/heightmap/'> &
    ModuleActions<typeof guiMacros, 'gui/macros/'> &
    ModuleActions<typeof guiMaintenance, 'gui/maintenance/'> &
    ModuleActions<typeof guiMiscellaneous, 'gui/miscellaneous/'> &
    ModuleActions<typeof guiNavigation, 'gui/navigation/'> &
    ModuleActions<typeof guiNotifications, 'gui/notifications/'> &
    ModuleActions<typeof guiPresets, 'gui/presets/'> &
    ModuleActions<typeof guiRemoteprinters, 'gui/remoteprinters/'> &
    ModuleActions<typeof guiWebcams, 'gui/webcams/'> &
    ModuleActions<typeof printer, 'printer/'> &
    ModuleActions<typeof printerTempHistory, 'printer/tempHistory/'> &
    ModuleActions<typeof server, 'server/'> &
    ModuleActions<typeof serverAnnouncements, 'server/announcements/'> &
    ModuleActions<typeof serverAuthorization, 'server/authorization/'> &
    ModuleActions<typeof serverHistory, 'server/history/'> &
    ModuleActions<typeof serverJobQueue, 'server/jobQueue/'> &
    ModuleActions<typeof serverPower, 'server/power/'> &
    ModuleActions<typeof serverSensor, 'server/sensor/'> &
    ModuleActions<typeof serverSpoolman, 'server/spoolman/'> &
    ModuleActions<typeof serverTimelapse, 'server/timelapse/'> &
    ModuleActions<typeof serverUpdateManager, 'server/updateManager/'> &
    ModuleActions<typeof socket, 'socket/'>
