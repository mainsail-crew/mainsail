/**
 * Route paths of the app.
 * This file must not import anything (especially no .vue files), because it is also
 * imported by vite.config.ts to build the service worker navigateFallbackAllowlist.
 */
export const ROUTE_PATHS = {
    dashboard: '/',
    farm: '/allPrinters',
    webcam: '/cam',
    console: '/console',
    heightmap: '/heightmap',
    gcodefiles: '/files',
    gcodeviewer: '/viewer',
    history: '/history',
    timelapse: '/timelapse',
    machine: '/config',
    embed: '/embed/:slug',
} as const
