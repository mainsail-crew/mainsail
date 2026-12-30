<template>
    <v-dialog v-model="showDialog" persistent :width="400">
        <panel
            card-class="select-printer-dialog"
            :icon="mdiConnection"
            :title="panelTitle"
            :margin-bottom="false"
            toolbar-color="toolbar">
            <template #buttons>
                <template v-if="!isConnecting && !connectingFailed && !initializationError">
                    <v-btn
                        v-if="dialogEditPrinter.bool"
                        icon
                        tile
                        class="minwidth-0"
                        @click="dialogEditPrinter.bool = false">
                        <v-icon>{{ mdiCloseThick }}</v-icon>
                    </v-btn>
                    <v-btn
                        v-else-if="dialogAddPrinter.bool"
                        icon
                        tile
                        class="minwidth-0"
                        @click="dialogAddPrinter.bool = false">
                        <v-icon>{{ mdiCloseThick }}</v-icon>
                    </v-btn>
                    <v-btn
                        v-else-if="printers.length > 0"
                        icon
                        tile
                        class="minwidth-0"
                        color="primary"
                        @click="checkPrinters">
                        <v-icon>{{ mdiSync }}</v-icon>
                    </v-btn>
                </template>
            </template>
            <v-card-text v-if="initializationError">
                <p class="text-center mb-0">{{ $t('ConnectionDialog.InitializationFailed') }}</p>
                <p class="text-center mt-1 red--text">
                    {{ $t('ConnectionDialog.ErrorMessage', { message: initializationError }) }}
                </p>
                <div class="text-center">
                    <v-btn text color="white" class="mr-3" @click="switchToChangePrinter">
                        {{ $t('SelectPrinterDialog.ChangePrinter') }}
                    </v-btn>
                    <v-btn text color="primary" @click="reconnect">{{ $t('SelectPrinterDialog.TryAgain') }}</v-btn>
                </div>
            </v-card-text>
            <v-card-text v-else-if="isConnecting || (isConnected && !guiIsReady)">
                <v-progress-linear
                    color="primary"
                    :indeterminate="isConnecting || initializationProgress === null"
                    :value="initializationProgress ?? 0" />
                <p v-if="!isConnecting && initializationStepText" class="text-center mt-3 mb-0 text--secondary">
                    {{ initializationStepText }}
                </p>
            </v-card-text>
            <v-card-text v-else-if="connectingFailed">
                <p>{{ $t('SelectPrinterDialog.CannotConnectTo', { host: formatHostname }) }}</p>
                <div class="text-center">
                    <v-btn text color="white" class="mr-3" @click="switchToChangePrinter">
                        {{ $t('SelectPrinterDialog.ChangePrinter') }}
                    </v-btn>
                    <v-btn text color="primary" @click="reconnect">{{ $t('SelectPrinterDialog.TryAgain') }}</v-btn>
                </div>
            </v-card-text>
            <v-form v-else-if="dialogAddPrinter.bool" v-model="addPrinterValid" @submit.prevent="addPrinter">
                <v-card-text>
                    <v-row>
                        <v-col class="col-8">
                            <v-text-field
                                v-model="dialogAddPrinter.hostname"
                                :rules="hostnameRules"
                                :label="$t('SelectPrinterDialog.HostnameIp')"
                                required
                                outlined
                                hide-details="auto"
                                dense />
                        </v-col>
                        <v-col class="col-4">
                            <v-text-field
                                v-model.number="dialogAddPrinter.port"
                                type="number"
                                hide-spin-buttons
                                :rules="portRules"
                                :label="$t('SelectPrinterDialog.Port')"
                                hide-details="auto"
                                required
                                outlined
                                dense />
                        </v-col>
                    </v-row>
                    <v-row v-if="showOptionalSettings">
                        <v-col :cols="6">
                            <v-text-field
                                v-model="dialogAddPrinter.path"
                                :rules="pathRules"
                                :label="$t('SelectPrinterDialog.Path')"
                                hide-details="auto"
                                outlined
                                dense />
                        </v-col>
                        <v-col :cols="6">
                            <v-text-field
                                v-model="dialogAddPrinter.name"
                                :label="$t('SelectPrinterDialog.Name')"
                                outlined
                                hide-details="auto"
                                dense />
                        </v-col>
                    </v-row>
                </v-card-text>
                <v-card-actions>
                    <v-checkbox
                        v-model="showOptionalSettings"
                        class="ml-2"
                        :on-icon="mdiShowOptional"
                        :off-icon="mdiHideOptional"
                        :true-value="false"
                        :false-value="true" />
                    <v-spacer />
                    <v-btn color="primary" text class="middle" type="submit" :disabled="!addPrinterValid">
                        {{ $t('SelectPrinterDialog.AddPrinter') }}
                    </v-btn>
                </v-card-actions>
            </v-form>
            <v-form v-else-if="dialogEditPrinter.bool" v-model="editPrinterValid" @submit.prevent="updatePrinter">
                <v-card-text>
                    <v-row>
                        <v-col class="col-8">
                            <v-text-field
                                v-model="dialogEditPrinter.hostname"
                                :rules="hostnameRules"
                                :label="$t('SelectPrinterDialog.HostnameIp')"
                                required
                                outlined
                                dense
                                hide-details="auto" />
                        </v-col>
                        <v-col class="col-4">
                            <v-text-field
                                v-model.number="dialogEditPrinter.port"
                                type="number"
                                hide-spin-buttons
                                :rules="portRules"
                                :label="$t('SelectPrinterDialog.Port')"
                                required
                                outlined
                                dense
                                hide-details="auto" />
                        </v-col>
                    </v-row>
                    <v-row v-if="showOptionalSettings">
                        <v-col :cols="6">
                            <v-text-field
                                v-model="dialogEditPrinter.path"
                                :rules="pathRules"
                                :label="$t('SelectPrinterDialog.Path')"
                                hide-details="auto"
                                outlined
                                dense />
                        </v-col>
                        <v-col :cols="6">
                            <v-text-field
                                v-model="dialogEditPrinter.name"
                                :label="$t('SelectPrinterDialog.Name')"
                                outlined
                                hide-details="auto"
                                dense />
                        </v-col>
                    </v-row>
                </v-card-text>
                <v-card-actions>
                    <v-btn color="red" icon tile class="minwidth-0 rounded" @click="delPrinter">
                        <v-icon small>{{ mdiDelete }}</v-icon>
                    </v-btn>
                    <v-checkbox
                        v-model="showOptionalSettings"
                        class="ml-2"
                        :on-icon="mdiShowOptional"
                        :off-icon="mdiHideOptional"
                        :true-value="false"
                        :false-value="true" />
                    <v-spacer />
                    <v-btn color="primary" text type="submit" :disabled="!editPrinterValid">
                        {{ $t('SelectPrinterDialog.UpdatePrinter') }}
                    </v-btn>
                </v-card-actions>
            </v-form>
            <v-card-text v-else class="mt-3">
                <v-row v-if="printers.length">
                    <v-col class="px-6">
                        <v-row v-for="(printer, index) in printers" :key="index">
                            <v-col
                                class="rounded transition-swing toolbar py-2 px-2 mb-2 overflow-hidden"
                                style="cursor: pointer"
                                @click="connect(printer)">
                                <v-row align="center">
                                    <v-col class="col-auto pr-0">
                                        <v-progress-circular
                                            v-if="printer.socket?.isConnecting"
                                            indeterminate
                                            color="primary"
                                            size="24"
                                            width="2.5" />
                                        <v-icon
                                            v-if="!printer.socket?.isConnecting"
                                            :color="getStatusIcon(printer).color">
                                            {{ getStatusIcon(printer).icon }}
                                        </v-icon>
                                    </v-col>
                                    <v-col>{{ getPrinterName(printer.id) }}</v-col>
                                    <v-col v-if="printer.socket?.loginRequired" class="col-auto pa-0">
                                        <v-btn text color="primary" @click.stop.prevent="openLoginDialog(printer)">
                                            {{ $t('LoginDialog.Login') }}
                                        </v-btn>
                                    </v-col>
                                    <v-col v-if="canAddPrinters" class="col-auto pa-0">
                                        <v-btn
                                            tile
                                            text
                                            icon
                                            large
                                            class="mr-1"
                                            @click.stop.prevent="editPrinter(printer)">
                                            <v-icon small>{{ mdiPencil }}</v-icon>
                                        </v-btn>
                                    </v-col>
                                </v-row>
                            </v-col>
                        </v-row>
                    </v-col>
                </v-row>
                <template v-if="instancesDB === 'browser'">
                    <v-row v-if="showCorsInfo">
                        <v-col>
                            <p v-if="printers.length === 0" class="text-center">
                                {{ $t('SelectPrinterDialog.Hello') }}
                            </p>
                            <p class="text-center">
                                {{ $t('SelectPrinterDialog.RememberToAdd', { cors: currentUrl }) }}
                            </p>
                            <p class="text-center mb-0">
                                {{ $t('SelectPrinterDialog.YouCanFindMore') }}
                                <br />
                                <a href="https://docs.mainsail.xyz/remotemode" target="_blank">
                                    https://docs.mainsail.xyz/remotemode
                                </a>
                                .
                            </p>
                        </v-col>
                    </v-row>
                    <v-row>
                        <v-col class="text-center mt-0">
                            <v-btn text color="primary" @click="createPrinter">
                                {{ $t('SelectPrinterDialog.AddPrinter') }}
                            </v-btn>
                        </v-col>
                    </v-row>
                </template>
                <v-row v-else-if="instancesDB === 'json' && printers.length === 0">
                    <v-col class="text-center mt-0">
                        <p class="text-center">
                            {{ $t('SelectPrinterDialog.AddPrintersToJson') }}
                        </p>
                    </v-col>
                </v-row>
            </v-card-text>
        </panel>
        <farm-printer-login-dialog v-if="loginPrinterId" v-model="showLoginDialog" :printer-id="loginPrinterId" />
    </v-dialog>
</template>

<script lang="ts">
import { Component, Mixins } from 'vue-property-decorator'
import BaseMixin from './mixins/base'
import FarmPrinterLoginDialog from '@/components/dialogs/FarmPrinterLoginDialog.vue'
import Panel from '@/components/ui/Panel.vue'
import { GuiRemoteprintersStatePrinter } from '@/store/gui/remoteprinters/types'
import {
    mdiCancel,
    mdiCheckboxMarkedCircle,
    mdiCloseThick,
    mdiCog,
    mdiCogOff,
    mdiConnection,
    mdiDelete,
    mdiLock,
    mdiPencil,
    mdiSync,
} from '@mdi/js'

@Component({
    components: { FarmPrinterLoginDialog, Panel },
})
export default class TheSelectPrinterDialog extends Mixins(BaseMixin) {
    addPrinterValid = false
    dialogAddPrinter = {
        bool: false,
        hostname: '',
        port: 7125,
        path: '/',
        name: '',
    }
    editPrinterValid = false
    dialogEditPrinter = {
        bool: false,
        id: '',
        hostname: '',
        port: 0,
        path: '/',
        name: '',
    }
    showOptionalSettings = false
    showLoginDialog = false
    loginPrinterId: string | null = null

    /**
     * Icons
     */
    mdiConnection = mdiConnection
    mdiCloseThick = mdiCloseThick
    mdiSync = mdiSync
    mdiDelete = mdiDelete
    mdiPencil = mdiPencil
    mdiShowOptional = mdiCog
    mdiHideOptional = mdiCogOff

    /**
     * Validation rules
     */
    get hostnameRules() {
        return [
            (v: string | null) => !!v || this.$t('SelectPrinterDialog.HostnameRequired'),
            (v: string | null) => !(v ?? '').startsWith('http:') || this.$t('SelectPrinterDialog.HostnameInvalid'),
            (v: string | null) => !(v ?? '').startsWith('https:') || this.$t('SelectPrinterDialog.HostnameInvalid'),
        ]
    }

    get portRules() {
        return [(v: number | string | null) => !!v || this.$t('SelectPrinterDialog.PortRequired')]
    }

    get pathRules() {
        return [(v: string | null) => !v || v.startsWith('/') || this.$t('SelectPrinterDialog.PathInvalid')]
    }

    get printers() {
        return this.$store.getters['gui/remoteprinters/getRemoteprinters'] ?? []
    }

    get canAddPrinters() {
        return this.instancesDB !== 'json'
    }

    get protocol() {
        return this.$store.state.socket.protocol
    }

    get defaultMoonrakerPort() {
        return this.protocol === 'wss' ? 7130 : 7125
    }

    get hostname() {
        return this.$store.state.socket.hostname
    }

    get port() {
        return this.$store.state.socket.port
    }

    get path() {
        return this.$store.state.socket.path
    }

    get name() {
        return this.$store.state.printer
    }

    get formatHostname() {
        return this.hostname + (this.port ? ':' + this.port : '') + this.path
    }

    get isConnected() {
        return this.$store.state.socket.isConnected
    }

    get isConnecting() {
        return this.$store.state.socket.isConnecting
    }

    get connectingFailed() {
        return this.$store.state.socket.connectingFailed
    }

    get showDialog() {
        return !this.isConnected || (this.isConnected && !this.guiIsReady)
    }

    get initializationProgress(): number | null {
        return this.$store.state.socket.initializationProgress
    }

    get initializationError(): string | null {
        return this.$store.state.socket.initializationError
    }

    get initializationStepText(): string | null {
        return this.$store.state.socket.initializationStep
    }

    get currentUrl() {
        let output = document.location.protocol + '//' + window.location.hostname
        if (parseInt(window.location.port) !== 80 && window.location.port !== '') output += ':' + window.location.port

        return output
    }

    get showCorsInfo() {
        if (this.printers.length) {
            this.printers.forEach((printer: GuiRemoteprintersStatePrinter) => {
                if (printer && !printer.socket?.isConnected) return true
            })

            return false
        }

        return true
    }

    get panelTitle() {
        if (this.dialogAddPrinter.bool) return this.$t('SelectPrinterDialog.AddPrinter')
        else if (this.dialogEditPrinter.bool) return this.$t('SelectPrinterDialog.EditPrinter')
        else if (this.initializationError) return this.$t('ConnectionDialog.Failed', { host: this.formatHostname })
        else if (this.isConnecting) return this.$t('SelectPrinterDialog.Connecting', { host: this.formatHostname })
        else if (this.isConnected && !this.guiIsReady) return this.$t('ConnectionDialog.Initializing')
        else if (this.connectingFailed)
            return this.$t('SelectPrinterDialog.ConnectionFailed', { host: this.formatHostname })
        else return this.$t('SelectPrinterDialog.SelectPrinter')
    }

    getPrinterName(id: string): string {
        return this.$store.getters['farm/printerName'](id)
    }

    getStatusIcon(printer: GuiRemoteprintersStatePrinter): { icon: string; color: string } {
        if (printer.socket?.isConnected) return { icon: mdiCheckboxMarkedCircle, color: 'green' }
        if (printer.socket?.loginRequired) return { icon: mdiLock, color: 'warning' }

        return { icon: mdiCancel, color: 'red' }
    }

    openLoginDialog(printer: GuiRemoteprintersStatePrinter) {
        this.loginPrinterId = printer.id ?? null
        this.showLoginDialog = true
    }

    createPrinter() {
        this.dialogAddPrinter.hostname = ''
        this.dialogAddPrinter.port = this.defaultMoonrakerPort
        this.dialogAddPrinter.bool = true
    }

    addPrinter() {
        const value = {
            hostname: this.dialogAddPrinter.hostname,
            port: this.dialogAddPrinter.port,
            path: this.dialogAddPrinter.path,
            name: this.dialogAddPrinter.name,
        }
        this.$store.dispatch('gui/remoteprinters/store', value)

        this.dialogAddPrinter.hostname = ''
        this.dialogAddPrinter.bool = false
        this.dialogAddPrinter.path = '/'
        this.dialogAddPrinter.name = ''
    }

    editPrinter(printer: GuiRemoteprintersStatePrinter) {
        this.dialogEditPrinter.hostname = printer.hostname
        this.dialogEditPrinter.port = printer.port
        this.dialogEditPrinter.id = printer.id ?? ''
        this.dialogEditPrinter.path = printer.path ?? '/'
        this.dialogEditPrinter.name = printer.name ?? ''
        this.dialogEditPrinter.bool = true

        this.showOptionalSettings = printer.name ? printer.name.length > 0 : false
    }

    updatePrinter() {
        const id = this.dialogEditPrinter.id
        const value = {
            hostname: this.dialogEditPrinter.hostname,
            port: this.dialogEditPrinter.port,
            path: this.dialogEditPrinter.path,
            name: this.dialogEditPrinter.name,
        }
        this.$store.dispatch('gui/remoteprinters/update', { id, value })

        this.dialogEditPrinter.bool = false
    }

    delPrinter() {
        this.$store.dispatch('gui/remoteprinters/delete', this.dialogEditPrinter.id)
        this.dialogEditPrinter.bool = false
    }

    connect(printer: GuiRemoteprintersStatePrinter) {
        const path = printer.path ?? ''
        this.$store.dispatch('socket/setData', {
            hostname: printer.hostname,
            port: printer.port,
            path,
        })
        const normPath = path.replaceAll(/(^\/*)|(\/*$)/g, '')
        const url =
            this.protocol +
            '://' +
            printer.hostname +
            ':' +
            printer.port +
            (normPath.length > 0 ? `/${normPath}` : '') +
            '/websocket'
        this.$socket.setUrl(url)
        this.$socket.reconnect()
    }

    reconnect() {
        this.$store.dispatch('socket/resetInitialization')
        this.$socket.reconnect()
    }

    switchToChangePrinter() {
        this.$store.dispatch('socket/resetInitialization')
        this.$socket.close()
        this.$store.dispatch('socket/setData', { connectingFailed: false })
    }

    checkPrinters() {
        this.printers.forEach((printer: GuiRemoteprintersStatePrinter) => {
            if (!printer || printer?.socket?.isConnected || printer?.socket?.isConnecting) return

            this.$store.dispatch(`farm/${printer.id}/connect`)
        })
    }

    async mounted() {
        await this.$store.dispatch('gui/remoteprinters/initFromLocalstorage')

        if (!('printer' in this.$route.query)) return

        const name = this.$route.query.printer.toString().toLowerCase()
        const matching = this.printers.filter(
            (printer: GuiRemoteprintersStatePrinter) => printer.name?.toLowerCase() === name
        )

        // no printers found with this name
        if (matching.length == 0) {
            window.console.error(`No printer with given name '${name}' found. Showing selection dialog instead.`)
            return
        }

        // multiple printers found with this name
        if (matching.length > 1) {
            window.console.error(`Multiple printers with name '${name}' found. Showing selection dialog instead.`)
            return
        }

        this.connect(matching[0])
    }
}
</script>
