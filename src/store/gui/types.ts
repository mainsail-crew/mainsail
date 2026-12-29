import { GuiMacrosState } from '@/store/gui/macros/types'
import { GuiConsoleState } from '@/store/gui/console/types'
import { GuiPresetsState } from '@/store/gui/presets/types'
import { GuiRemoteprintersState } from '@/store/gui/remoteprinters/types'
import { HistoryListRowJob } from '@/store/server/history/types'
import { HistoryListRowMaintenance } from '@/store/gui/maintenance/types'
import { GuiNotificationState } from '@/store/gui/notifications/types'
import { FileStateFile, FileStateGcodefile } from '@/store/files/types'
import { GuiNavigationState } from '@/store/gui/navigation/types'
import { GuiGcodehistoryState } from '@/store/gui/gcodehistory/types'
import { GuiMiscellaneousState } from '@/store/gui/miscellaneous/types'
import { GuiMaintenanceState } from '@/store/gui/maintenance/types'
import { GuiWebcamState } from '@/store/gui/webcams/types'
import { GuiHeightmapState } from '@/store/gui/heightmap/types'
import { DeepPartial } from '@/types/utils'

/** A row of the history list, a print job or a maintenance entry */
export type GuiStateHistoryListRow = HistoryListRowJob | HistoryListRowMaintenance

export type GuiViewport = 'mobile' | 'tablet' | 'desktop' | 'widescreen'
export type GuiStateInitPayload = DeepPartial<GuiState>

export interface GuiState {
    initVersion: string | null
    general: {
        printername: string
        language: string
        dateFormat: string | null
        timeFormat: string | null
        calcPrintProgress: 'file-relative' | 'file-absolute' | 'slicer' | 'filament'
        calcEstimateTime: string[] // file, filament are possible values
        calcEtaTime: string[] // file, filament, slicer are possible values
    }
    console?: GuiConsoleState
    control: {
        style: 'bars' | 'circle' | 'cross'
        hideDuringPrint: boolean
        actionButton: null | 'm84' | 'qgl' | 'ztilt'
        enableXYHoming: boolean
        feedrateXY: number
        stepsXY: number[]
        feedrateZ: number
        offsetsZ: number[]
        offsetZSaveOption: null | 'Z_OFFSET_APPLY_ENDSTOP' | 'Z_OFFSET_APPLY_PROBE'
        stepsZ: number[]
        stepsAll: number[]
        stepsCircleXY: number[]
        stepsCircleZ: number[]
        selectedCrossStep: null | number
        reverseX: boolean
        reverseY: boolean
        reverseZ: boolean
        extruder: {
            feedamount: number
            feedamounts: number[]
            feedrate: number
            feedrates: number[]
            showEstimatedExtrusionInfo: boolean
        }
    }
    dashboard: GuiStateDashboard
    editor: {
        escToClose: boolean
        confirmUnsavedChanges: boolean
        klipperDocsTooltips: boolean
        klipperRestartMethod: 'FIRMWARE_RESTART' | 'RESTART'
        tabSize: number
        fileStructureSidebar: boolean
    }
    gcodePreview: {
        showPrintPreview: boolean
        showMovePath: boolean
    }
    gcodeViewer: {
        extruderColors: string[]
        gridColor: string
        backgroundColor: string
        colorMode: number
        showAxes: boolean
        minFeed: number
        maxFeed: number
        minFeedColor: string
        maxFeedColor: string
        progressColor: string
        showCursor: boolean
        showTravelMoves: boolean
        showObjectSelection: boolean
        hdRendering: boolean
        forceLineRendering: boolean
        transparency: boolean
        voxelMode: boolean
        voxelWidth: number
        voxelHeight: number
        specularLighting: boolean
        klipperCache: {
            kinematics: string | null
            axis_minimum: number[] | null
            axis_maximum: number[] | null
        }
        showGCode: boolean
        cncMode: boolean
    }
    macros?: GuiMacrosState
    navigation?: GuiNavigationState
    notifications?: GuiNotificationState
    presets?: GuiPresetsState
    remoteprinters?: GuiRemoteprintersState
    uiSettings: {
        mode: 'dark' | 'light'
        theme: string
        logo: string
        primary: string
        displayCancelPrint: boolean
        lockSlidersOnTouchDevices: boolean
        lockSlidersDelay: number
        confirmOnEmergencyStop: boolean
        confirmOnCoolDown: boolean
        confirmOnPowerDeviceChange: boolean
        confirmOnCancelJob: boolean
        boolBigThumbnail: boolean
        bigThumbnailBackground: string
        boolWideNavDrawer: boolean
        boolHideUploadAndPrintButton: boolean
        navigationStyle: 'iconsAndText' | 'iconsOnly'
        defaultNavigationStateSetting: 'alwaysOpen' | 'alwaysClosed' | 'lastState'
        powerDeviceName: string | null
        progressAsFavicon: boolean
        hideSaveConfigForBedMash: boolean
        disableFanAnimation: boolean
        boolManualProbeDialog: boolean
        boolBedScrewsDialog: boolean
        boolScrewsTiltAdjustDialog: boolean
        tempchartHeight: number
        hideUpdateWarnings: boolean
        printstatusThumbnailZoom: boolean
        dashboardFilesLimit: number
        dashboardFilesFilter: GuiStateUiSettingsDashboardFilesFilter[]
        dashboardHistoryLimit: number
        hideOtherInstances: boolean
    }
    view: {
        afc: {
            hiddenExtruders: string[]
            hiddenUnits: string[]
            showFilamentName: boolean
            showLaneInfinite: boolean
            showUnitIcons: boolean
            showTd1Color: boolean
        }
        configfiles: {
            countPerPage: number
            sortBy: string
            sortDesc: boolean
            showHiddenFiles: boolean
            hideBackupFiles: boolean
            currentPath: string
            rootPath: string
            selectedFiles: FileStateFile[]
        }
        extruder: {
            showTools: boolean
            showExtrusionFactor: boolean
            showPressureAdvance: boolean
            showFirmwareRetraction: boolean
            showExtruderControl: boolean
        }
        gcodefiles: {
            countPerPage: number
            search: string
            sortBy: string
            sortDesc: boolean
            showHiddenFiles: boolean
            showPrintedFiles: boolean
            hideMetadataColumns: string[]
            orderMetadataColumns: string[]
            currentPath: string
            selectedFiles: FileStateGcodefile[]
        }
        heightmap: {
            probed: boolean
            mesh: boolean
            flat: boolean
            wireframe: boolean
            scaleGradient: boolean
            scaleZMax: number
        }
        history: {
            countPerPage: number
            toggleChartCol2: 'chart' | 'table'
            toggleChartCol3: string
            hidePrintStatus: string[]
            hideColums: string[]
            selectedJobs: GuiStateHistoryListRow[]
            showMaintenanceEntries: boolean
            showPrintJobs: boolean
        }
        jobqueue: {
            countPerPage: number
        }
        lockedSliders: string[]
        tempchart: {
            boolTempchart: boolean
            hiddenDataset: string[]
            hideMcuHostSensors: boolean
            hideMonitors: boolean
            autoscale: boolean
            datasetSettings: Record<string, GuiTempchartDatasetSetting>
        }
        timelapse: {
            countPerPage: number
            sortBy: string
            sortDesc: boolean
            showHiddenFiles: boolean
            currentPath: string
            selectedFiles: FileStateFile[]
        }
        toolhead: {
            showPosition: boolean
            showCoordinates: boolean
            showControl: boolean
            showZOffset: boolean
            showSpeedFactor: boolean
        }
        webcam: {
            currentCam: {
                dashboard: string
                page: string
            }
        }
        mmu: {
            showClogDetection: boolean
            showTtgMap: boolean
            showDetails: boolean
            largeFilamentStatus: boolean
            showLogos: boolean
            showName: boolean
            showClimate: boolean
            showToolNumber: boolean
            showUnavailableSpoolColor: boolean
        }
    }
}

/**
 * The state of the gui module including the state of its sub modules.
 * Some sub modules are optional in GuiState, because they are also part of the settings in the database.
 */
export interface GuiStateWithModules extends GuiState {
    console: GuiConsoleState
    gcodehistory: GuiGcodehistoryState
    heightmap: GuiHeightmapState
    macros: GuiMacrosState
    maintenance: GuiMaintenanceState
    miscellaneous: GuiMiscellaneousState
    navigation: GuiNavigationState
    notifications: GuiNotificationState
    presets: GuiPresetsState
    remoteprinters: GuiRemoteprintersState
    webcams: GuiWebcamState
}

export interface GuiStateDashboard {
    nonExpandPanels: Record<GuiViewport, string[]>
    mobileLayout: GuiStateLayoutoption[]
    tabletLayout1: GuiStateLayoutoption[]
    tabletLayout2: GuiStateLayoutoption[]
    desktopLayout1: GuiStateLayoutoption[]
    desktopLayout2: GuiStateLayoutoption[]
    widescreenLayout1: GuiStateLayoutoption[]
    widescreenLayout2: GuiStateLayoutoption[]
    widescreenLayout3: GuiStateLayoutoption[]
}

export interface GuiStateLayoutoption {
    name: string
    visible: boolean
}

export type GuiStateUiSettingsDashboardFilesFilter = 'new' | 'failed' | 'completed'

export interface GuiTempchartDatasetSetting {
    temperature?: boolean
    target?: boolean
    power?: boolean
    speed?: boolean
    color?: string
    additionalSensors?: Record<string, boolean>
}
