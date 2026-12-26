import type { mutations as root } from '@/store/mutations'
import type { mutations as editor } from '@/store/editor/mutations'
import type { mutations as farmPrinter } from '@/store/farm/printer/mutations'
import type { mutations as files } from '@/store/files/mutations'
import type { mutations as gcodeviewer } from '@/store/gcodeviewer/mutations'
import type { mutations as gui } from '@/store/gui/mutations'
import type { mutations as guiConsole } from '@/store/gui/console/mutations'
import type { mutations as guiGcodehistory } from '@/store/gui/gcodehistory/mutations'
import type { mutations as guiHeightmap } from '@/store/gui/heightmap/mutations'
import type { mutations as guiMacros } from '@/store/gui/macros/mutations'
import type { mutations as guiMaintenance } from '@/store/gui/maintenance/mutations'
import type { mutations as guiMiscellaneous } from '@/store/gui/miscellaneous/mutations'
import type { mutations as guiNavigation } from '@/store/gui/navigation/mutations'
import type { mutations as guiNotifications } from '@/store/gui/notifications/mutations'
import type { mutations as guiPresets } from '@/store/gui/presets/mutations'
import type { mutations as guiRemoteprinters } from '@/store/gui/remoteprinters/mutations'
import type { mutations as guiWebcams } from '@/store/gui/webcams/mutations'
import type { mutations as printer } from '@/store/printer/mutations'
import type { mutations as printerTempHistory } from '@/store/printer/tempHistory/mutations'
import type { mutations as server } from '@/store/server/mutations'
import type { mutations as serverAnnouncements } from '@/store/server/announcements/mutations'
import type { mutations as serverAuthorization } from '@/store/server/authorization/mutations'
import type { mutations as serverHistory } from '@/store/server/history/mutations'
import type { mutations as serverJobQueue } from '@/store/server/jobQueue/mutations'
import type { mutations as serverPower } from '@/store/server/power/mutations'
import type { mutations as serverSensor } from '@/store/server/sensor/mutations'
import type { mutations as serverSpoolman } from '@/store/server/spoolman/mutations'
import type { mutations as serverTimelapse } from '@/store/server/timelapse/mutations'
import type { mutations as serverUpdateManager } from '@/store/server/updateManager/mutations'
import type { mutations as socket } from '@/store/socket/mutations'

/** Adds the namespace of the module to the names of its mutations */
type ModuleMutations<T, Namespace extends string = ''> = {
    readonly [K in keyof T & string as `${Namespace}${K}`]: T[K]
}

/** Mutations of the dynamic farm printer modules, relative to the farm module, e.g. `${id}/setSocket` */
export type FarmPrinterMutations = ModuleMutations<typeof farmPrinter, `${string}/`>

/**
 * All mutations of the store, e.g. for `$store.commit('files/setRootPermissions', payload)`.
 * Add new store modules here, otherwise their mutations are unknown to TypeScript.
 */
export type RootMutations = ModuleMutations<typeof root> &
    ModuleMutations<typeof editor, 'editor/'> &
    ModuleMutations<typeof farmPrinter, `farm/${string}/`> &
    ModuleMutations<typeof files, 'files/'> &
    ModuleMutations<typeof gcodeviewer, 'gcodeviewer/'> &
    ModuleMutations<typeof gui, 'gui/'> &
    ModuleMutations<typeof guiConsole, 'gui/console/'> &
    ModuleMutations<typeof guiGcodehistory, 'gui/gcodehistory/'> &
    ModuleMutations<typeof guiHeightmap, 'gui/heightmap/'> &
    ModuleMutations<typeof guiMacros, 'gui/macros/'> &
    ModuleMutations<typeof guiMaintenance, 'gui/maintenance/'> &
    ModuleMutations<typeof guiMiscellaneous, 'gui/miscellaneous/'> &
    ModuleMutations<typeof guiNavigation, 'gui/navigation/'> &
    ModuleMutations<typeof guiNotifications, 'gui/notifications/'> &
    ModuleMutations<typeof guiPresets, 'gui/presets/'> &
    ModuleMutations<typeof guiRemoteprinters, 'gui/remoteprinters/'> &
    ModuleMutations<typeof guiWebcams, 'gui/webcams/'> &
    ModuleMutations<typeof printer, 'printer/'> &
    ModuleMutations<typeof printerTempHistory, 'printer/tempHistory/'> &
    ModuleMutations<typeof server, 'server/'> &
    ModuleMutations<typeof serverAnnouncements, 'server/announcements/'> &
    ModuleMutations<typeof serverAuthorization, 'server/authorization/'> &
    ModuleMutations<typeof serverHistory, 'server/history/'> &
    ModuleMutations<typeof serverJobQueue, 'server/jobQueue/'> &
    ModuleMutations<typeof serverPower, 'server/power/'> &
    ModuleMutations<typeof serverSensor, 'server/sensor/'> &
    ModuleMutations<typeof serverSpoolman, 'server/spoolman/'> &
    ModuleMutations<typeof serverTimelapse, 'server/timelapse/'> &
    ModuleMutations<typeof serverUpdateManager, 'server/updateManager/'> &
    ModuleMutations<typeof socket, 'socket/'>
