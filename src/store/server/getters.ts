import { GetterTree } from 'vuex'
import { ServerState, ServerStateEvent } from '@/store/server/types'
import { formatConsoleMessage } from '@/plugins/helpers'
import { RootState } from '@/store/types'

export const getters = {
    getConsoleEvents:
        (state) =>
        (reverse = true, limit = 500): ServerStateEvent[] => {
            const events = state.events.slice(-limit)

            if (events.length < 20 && !state.console_cleared_this_session) {
                const date = events.length ? events[0].date : new Date()
                let message = ''

                message += '- Type <a class="command text--blue">HELP</a> to get a list of available commands.\n'
                message += '- Click on the "?" button to get a searchable list.\n'
                message += '- Commands in the console are clickable and will be placed into the input field.\n'
                message +=
                    '- Use the tab key to complete your inputs. If there are several options, a list is displayed.\n'
                message += '- Use the ⇵ arrow keys to navigate through the previous entries.\n'

                events.unshift({
                    id: 'console-help',
                    date: date,
                    message: message,
                    formatMessage: formatConsoleMessage(message),
                    type: 'response',
                })
            }

            return reverse ? events.reverse() : events
        },

    getConfigSection:
        (state) =>
        <T = Record<string, unknown>>(section: string, fallback: T | null = null): T | null => {
            const config = state.config?.config ?? {}
            if (section in config) return config[section] as T
            return fallback
        },

    getConfigValue:
        (state, getters) =>
        <T = unknown>(section: string, attribute: string, fallback: T | null = null): T | null => {
            const sectionData = getters.getConfigSection(section)
            if (sectionData !== null && attribute in sectionData) return sectionData[attribute] as T
            return fallback
        },

    throttledStateFlags: (state): string[] =>
        state.throttled_state.flags
            .filter((flag) => flag !== '?')
            .map((flag) => {
                flag = flag.replace(/[ -]/g, '')
                return flag.charAt(0).toUpperCase() + flag.slice(1)
            }),
} satisfies GetterTree<ServerState, RootState>
