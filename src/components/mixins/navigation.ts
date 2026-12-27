import Component from 'vue-class-component'
import routes, { AppRoute } from '@/routes'
import { Mixins, Watch } from 'vue-property-decorator'
import { mdiLinkVariant, mdiViewDashboardOutline } from '@mdi/js'
import BaseMixin from '@/components/mixins/base'
import type { KlipperConfigSettings } from '@/types/klipper/settings'
import { GuiNavigationStateEntry } from '@/store/gui/navigation/types'

export const NAVI_TARGET_EMBED = 'embed'

const LOG_PREFIX = '[Navigation]'
const logWarning = (...args: unknown[]) => window.console.warn(LOG_PREFIX, ...args)

// route of a navi.json link with "target": "embed", derived from its title so it survives a reload.
export function naviEmbedPath(title: string): string | undefined {
    const slug = title
        // split accented letters into base letter + accent mark ("ů" -> "u" + "̊")
        .normalize('NFKD')
        // remove those accent marks, so only the base letter is left ("pohonů" -> "pohonu")
        .replace(/[\u0300-\u036f]/g, '')
        .toLowerCase()
        // replace spaces, punctuation, emojis etc. with a single "-" ("a / b" -> "a-b")
        .replace(/[^a-z0-9]+/g, '-')
        // remove "-" at the start/end, left over from leading/trailing spaces ("-a-b-" -> "a-b")
        .replace(/^-+|-+$/g, '')

    if (!slug) return undefined

    return `/embed/${slug}`
}

export interface NaviPoint {
    type: 'link' | 'route'
    title: string
    orgTitle?: string
    to?: string
    href?: string
    target?: string
    icon: string
    position: number
    visible: boolean
}

export type CustomNaviLinksStatus = 'loading' | 'loaded' | 'error'

@Component
export default class NavigationMixin extends Mixins(BaseMixin) {
    customNaviLinks: NaviPoint[] = []
    customNaviLinksStatus: CustomNaviLinksStatus = 'loading'

    get countPrinters() {
        return this.$store.getters['farm/printerCount']
    }

    get routesNaviPoints(): NaviPoint[] {
        const points: NaviPoint[] = []

        if (this.countPrinters) {
            points.push({
                title: this.$t('App.Printers'),
                icon: mdiViewDashboardOutline,
                to: '/allPrinters',
                position: 0,
                visible: true,
            } as NaviPoint)
        }

        routes
            .filter((element) => {
                return element.showInNavi && this.showInNavi(element)
            })
            .forEach((element) => {
                const [position, visible] = this.getUiSettings({
                    type: 'route',
                    title: element.title ?? 'unknown',
                    visible: true,
                    position: element.position ?? 999,
                })

                points.push({
                    type: 'route',
                    title: this.$t(`Router.${element.title}`),
                    orgTitle: element.title,
                    icon: element.icon,
                    to: element.path,
                    position,
                    visible,
                } as NaviPoint)
            })

        if (this.customNaviLinks.length) {
            this.customNaviLinks.forEach((element) => {
                const [position, visible] = this.getUiSettings({
                    type: 'link',
                    title: element.title ?? 'unknown',
                    visible: element.visible ?? true,
                    position: element.position ?? 999,
                })

                const embedded = element.target === NAVI_TARGET_EMBED
                const embedPath = embedded ? naviEmbedPath(element.title) : undefined

                // skip embed links without a usable route
                if (embedded && !embedPath) {
                    logWarning(
                        `Skipping embed link "${element.title}" in navi.json: the title has no latin letters or digits for its route.`
                    )
                    return
                }

                points.push({
                    type: 'link',
                    title: element.title,
                    icon: element.icon,
                    to: embedPath,
                    href: element.href,
                    target: embedded ? undefined : element.target,
                    position,
                    visible,
                })
            })
        }

        return points
    }

    get naviPoints(): NaviPoint[] {
        return this.routesNaviPoints.sort((a, b) => a.position - b.position)
    }

    get visibleNaviPoints(): NaviPoint[] {
        return this.naviPoints.filter((entry) => entry.visible)
    }

    get uiSettings(): GuiNavigationStateEntry[] {
        return this.$store.state.gui.navigation.entries
    }

    get klippy_state(): string {
        return this.$store.state.server.klippy_state
    }

    get moonrakerComponents(): string[] {
        return this.$store.state.server.components
    }

    get registeredDirectories(): string[] {
        return this.$store.state.server.registered_directories
    }

    get klipperConfigfileSettings(): KlipperConfigSettings {
        return this.$store.state.printer.configfile?.settings ?? {}
    }

    get sidebarNaviFile(): string | null {
        return this.$store.getters['files/customNaviPointsUrl']
    }

    get webcamCount(): number {
        return this.$store.getters['gui/webcams/getWebcams'].length
    }

    @Watch('sidebarNaviFile', { immediate: true })
    async sidebarNaviFileChanged(newVal: string | null) {
        this.customNaviLinks = []
        this.customNaviLinksStatus = 'loading'

        // stop if no file is set
        if (!newVal) {
            this.customNaviLinksStatus = 'loaded'
            return
        }

        const content = await this.$http
            .get<NaviPoint[]>(newVal)
            .then(({ data }) => {
                // axios returns invalid JSON as a string
                if (!Array.isArray(data)) throw new Error('The file must contain a JSON array')

                return data
            })
            .catch((err) => {
                window.console.error('Unable to load .theme/navi.json.', err)
                return null
            })

        if (content === null) {
            this.customNaviLinksStatus = 'error'
            return
        }

        content.forEach((item: NaviPoint) => {
            this.customNaviLinks.push({
                title: item.title ?? 'Unknown',
                icon: item.icon ?? mdiLinkVariant,
                href: item.href ?? '#',
                target: item.target ?? undefined,
                position: item.position ?? 999,
            } as NaviPoint)
        })
        this.customNaviLinksStatus = 'loaded'
    }

    showInNavi(route: AppRoute): boolean {
        if (['shutdown', 'error', 'disconnected'].includes(this.klippy_state) && !route.alwaysShow) return false
        else if (route.title === 'Webcam' && this.webcamCount === 0) return false
        else if (route.moonrakerComponent && !this.moonrakerComponents.includes(route.moonrakerComponent)) return false
        else if (route.registeredDirectory && !this.registeredDirectories.includes(route.registeredDirectory))
            return false
        else if (route.klipperComponent && !(route.klipperComponent in this.klipperConfigfileSettings)) return false
        else if (route.klipperIsConnected && !this.klippyIsConnected) return false

        return true
    }

    getUiSettings(entry: GuiNavigationStateEntry): [number, boolean] {
        const index = this.uiSettings.findIndex((point) => {
            return point.title === entry.title && point.type === entry.type
        })

        if (index === -1) return [entry.position, entry.visible]

        return [this.uiSettings[index].position, this.uiSettings[index].visible]
    }
}
