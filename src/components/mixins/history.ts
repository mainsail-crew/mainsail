import Vue from 'vue'
import Component from 'vue-class-component'
import { ServerHistoryStateJob } from '@/store/server/history/types'
import { GuiStateHistoryListRow } from '@/store/gui/types'

/** A history field of a Moonraker sensor (`history_field_*` option) */
interface MoonrakerHistoryField {
    desc?: string
    units?: string
    parameter?: string
}

@Component
export default class HistoryMixin extends Vue {
    get hidePrintStatus() {
        return this.$store.state.gui.view.history.hidePrintStatus ?? []
    }

    get allJobs() {
        return this.$store.state.server.history.jobs ?? []
    }

    get jobs() {
        return this.allJobs.filter((job: ServerHistoryStateJob) => {
            return !this.hidePrintStatus.includes(job.status)
        })
    }

    get selectedJobs(): ServerHistoryStateJob[] {
        const entries = this.$store.state.gui.view.history.selectedJobs ?? []

        return entries.filter((entry: GuiStateHistoryListRow) => entry.type === 'job')
    }

    get moonrakerHistoryFields() {
        const config = this.$store.state.server.config.config ?? {}
        const sensors = Object.keys(config).filter((key) => key.startsWith('sensor '))
        const historyFields: { desc: string; unit: string; provider: string; name: string; parameter: string }[] = []

        sensors.forEach((configName) => {
            const sensor = config[configName] ?? {}

            Object.keys(sensor)
                .filter((key) => key.startsWith('history_field_'))
                .forEach((key) => {
                    const historyField = (sensor[key] ?? {}) as MoonrakerHistoryField

                    historyFields.push({
                        desc: historyField.desc ?? '',
                        unit: historyField.units ?? '',
                        provider: configName,
                        parameter: historyField.parameter ?? '',
                        name: key,
                    })
                })
        })

        return historyFields
    }
}
