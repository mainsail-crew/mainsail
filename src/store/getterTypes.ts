import type { getters as root } from '@/store/getters'
import type { getters as editor } from '@/store/editor/getters'
import type { getters as farm } from '@/store/farm/getters'
import type { getters as farmPrinter } from '@/store/farm/printer/getters'
import type { getters as files } from '@/store/files/getters'
import type { getters as gcodeviewer } from '@/store/gcodeviewer/getters'
import type { getters as gui } from '@/store/gui/getters'
import type { getters as guiConsole } from '@/store/gui/console/getters'
import type { getters as guiGcodehistory } from '@/store/gui/gcodehistory/getters'
import type { getters as guiHeightmap } from '@/store/gui/heightmap/getters'
import type { getters as guiMacros } from '@/store/gui/macros/getters'
import type { getters as guiMaintenance } from '@/store/gui/maintenance/getters'
import type { getters as guiMiscellaneous } from '@/store/gui/miscellaneous/getters'
import type { getters as guiNavigation } from '@/store/gui/navigation/getters'
import type { getters as guiNotifications } from '@/store/gui/notifications/getters'
import type { getters as guiPresets } from '@/store/gui/presets/getters'
import type { getters as guiRemoteprinters } from '@/store/gui/remoteprinters/getters'
import type { getters as guiWebcams } from '@/store/gui/webcams/getters'
import type { getters as printer } from '@/store/printer/getters'
import type { getters as printerTempHistory } from '@/store/printer/tempHistory/getters'
import type { getters as server } from '@/store/server/getters'
import type { getters as serverAnnouncements } from '@/store/server/announcements/getters'
import type { getters as serverAuthorization } from '@/store/server/authorization/getters'
import type { getters as serverHistory } from '@/store/server/history/getters'
import type { getters as serverJobQueue } from '@/store/server/jobQueue/getters'
import type { getters as serverPower } from '@/store/server/power/getters'
import type { getters as serverSensor } from '@/store/server/sensor/getters'
import type { getters as serverSpoolman } from '@/store/server/spoolman/getters'
import type { getters as serverTimelapse } from '@/store/server/timelapse/getters'
import type { getters as serverUpdateManager } from '@/store/server/updateManager/getters'
import type { getters as socket } from '@/store/socket/getters'

/** Maps the getters of a module to their return types and adds the namespace of the module to the names */
type ModuleGetters<T, Namespace extends string = ''> = {
    readonly [K in keyof T & string as `${Namespace}${K}`]: T[K] extends (...args: never[]) => infer R ? R : never
}

/**
 * All getters of the store with their return types, e.g. `$store.getters['printer/printPercent']`.
 * Add new store modules here, otherwise their getters are unknown to TypeScript.
 */
export type RootGetters = ModuleGetters<typeof root> &
    ModuleGetters<typeof editor, 'editor/'> &
    ModuleGetters<typeof farm, 'farm/'> &
    ModuleGetters<typeof farmPrinter, `farm/${string}/`> &
    ModuleGetters<typeof files, 'files/'> &
    ModuleGetters<typeof gcodeviewer, 'gcodeviewer/'> &
    ModuleGetters<typeof gui, 'gui/'> &
    ModuleGetters<typeof guiConsole, 'gui/console/'> &
    ModuleGetters<typeof guiGcodehistory, 'gui/gcodehistory/'> &
    ModuleGetters<typeof guiHeightmap, 'gui/heightmap/'> &
    ModuleGetters<typeof guiMacros, 'gui/macros/'> &
    ModuleGetters<typeof guiMaintenance, 'gui/maintenance/'> &
    ModuleGetters<typeof guiMiscellaneous, 'gui/miscellaneous/'> &
    ModuleGetters<typeof guiNavigation, 'gui/navigation/'> &
    ModuleGetters<typeof guiNotifications, 'gui/notifications/'> &
    ModuleGetters<typeof guiPresets, 'gui/presets/'> &
    ModuleGetters<typeof guiRemoteprinters, 'gui/remoteprinters/'> &
    ModuleGetters<typeof guiWebcams, 'gui/webcams/'> &
    ModuleGetters<typeof printer, 'printer/'> &
    ModuleGetters<typeof printerTempHistory, 'printer/tempHistory/'> &
    ModuleGetters<typeof server, 'server/'> &
    ModuleGetters<typeof serverAnnouncements, 'server/announcements/'> &
    ModuleGetters<typeof serverAuthorization, 'server/authorization/'> &
    ModuleGetters<typeof serverHistory, 'server/history/'> &
    ModuleGetters<typeof serverJobQueue, 'server/jobQueue/'> &
    ModuleGetters<typeof serverPower, 'server/power/'> &
    ModuleGetters<typeof serverSensor, 'server/sensor/'> &
    ModuleGetters<typeof serverSpoolman, 'server/spoolman/'> &
    ModuleGetters<typeof serverTimelapse, 'server/timelapse/'> &
    ModuleGetters<typeof serverUpdateManager, 'server/updateManager/'> &
    ModuleGetters<typeof socket, 'socket/'>
