import { SocketState } from '@/store/socket/types'
import { ServerStateWithModules } from '@/store/server/types'
import { PrinterStateWithModules } from '@/store/printer/types'
import { GuiStateWithModules } from '@/store/gui/types'
import { EditorState } from '@/store/editor/types'
import { FarmState } from '@/store/farm/types'
import { FileState } from '@/store/files/types'
import { GcodeviewerState } from '@/store/gcodeviewer/types'

/** The state of the root module (without the state of the modules) */
export interface RootStateBase {
    packageVersion: string
    debugMode: boolean
    naviDrawer: boolean | null
    instancesDB: 'moonraker' | 'browser' | 'json'
    configInstances: ConfigJsonInstance[]
}

/** The state of the whole store */
export interface RootState extends RootStateBase {
    socket: SocketState
    gui: GuiStateWithModules
    printer: PrinterStateWithModules
    server: ServerStateWithModules
    editor: EditorState
    farm: FarmState
    files: FileState
    gcodeviewer: GcodeviewerState
}

export interface RootStateDependency {
    serviceName: string
    installedVersion: string
    neededVersion: string
}

export interface ConfigJson {
    defaultTheme?: 'dark' | 'light'
    hostname?: string | null
    port?: string | number | null
    path?: string | null
    instancesDB?: 'moonraker' | 'browser' | 'json'
    instances?: ConfigJsonInstance[]
}

export interface ConfigJsonInstance {
    hostname: string
    port?: number
    path?: string
}

export interface Theme {
    name: string
    displayName: string
    colorLogo: string
    colorPrimary?: string
    logo?: {
        show: boolean
        light: boolean
    }
    sidebarBackground?: {
        show: boolean
        light: boolean
    }
    mainBackground?: {
        show: boolean
        light: boolean
    }
    css?: boolean
}

export interface KlipperRepos {
    [name: string]: {
        url: string
        docsLanguages?: string[]
    }
}
