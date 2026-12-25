import { ActionTree } from 'vuex'
import { EditorOpenFilePayload, EditorRequestType, EditorState } from '@/store/editor/types'
import { editorRequests } from './requestTracker'
import { RootState } from '@/store/types'
import axios from 'axios'
import { sha256 } from 'js-sha256'
import Vue from 'vue'
import i18n from '@/plugins/i18n'
import { escapePath, formatFilesize, hashEditorContent } from '@/plugins/helpers'

const LOG_PREFIX = '[EDITOR]'
const logError = (...args: unknown[]) => window.console.error(LOG_PREFIX, ...args)

export const actions: ActionTree<EditorState, RootState> = {
    reset({ commit, dispatch }): void {
        dispatch('cancelLoad')
        commit('reset')
    },

    async openFile({ commit, rootGetters }, payload: EditorOpenFilePayload): Promise<boolean> {
        const fullFilepathArray = [payload.root]
        const path = payload.path.replace(/^\/+|\/+$/g, '')
        if (path !== '') fullFilepathArray.push(path)
        fullFilepathArray.push(payload.filename)

        const fullFilepath = fullFilepathArray.join('/')
        const url = `${rootGetters['socket/getUrl']}/server/files/${escapePath(fullFilepath)}?${Date.now()}`
        const controller = editorRequests.start('download')
        commit('startLoader', { type: 'download', filename: payload.filename })

        try {
            const response = await axios.get<Blob>(url, {
                signal: controller.signal,
                timeout: payload.timeout,
                onDownloadProgress: (progressEvent): void =>
                    commit('updateLoaderProgress', {
                        type: 'download',
                        loaded: progressEvent.loaded,
                        speed: formatFilesize(progressEvent.rate ?? 0),
                        total: payload.size ?? 0,
                    }),
                responseType: 'blob',
            })

            const content = await response.data.text()
            if (!editorRequests.isCurrent('download', controller)) return false

            commit('openFile', {
                filename: payload.filename,
                fileroot: payload.root,
                permissions: payload.permissions,
                filepath: path,
                file: content,
            })

            return true
        } catch (error) {
            if (axios.isCancel(error)) return false

            logError(error)
            Vue.$toast.error(i18n.t('Editor.FailedLoad', { filename: payload.filename }).toString())

            return false
        } finally {
            if (editorRequests.finish('download', controller)) {
                commit('resetLoader', 'download')
            }
        }
    },

    async saveFile(
        { state, commit, dispatch, rootGetters, rootState },
        payload: {
            content: string
            restartServiceName: string | null
            timeout?: number
            target?: Pick<EditorState, 'filename' | 'fileroot' | 'filepath'>
        }
    ): Promise<boolean> {
        const { filename, fileroot, filepath } = payload.target ?? state

        const content = new Blob([payload.content], { type: 'text/plain' })
        const formData = new FormData()
        formData.append('file', content, filename)
        formData.append('root', fileroot)
        formData.append('path', filepath)
        formData.append('checksum', sha256(payload.content))

        const url = rootGetters['socket/getUrl'] + '/server/files/upload'
        const controller = editorRequests.start('upload')
        commit('startLoader', { type: 'upload', filename })

        try {
            const response = await axios.post<{ item: { path: string } }>(url, formData, {
                signal: controller.signal,
                timeout: payload.timeout,
                onUploadProgress: (progressEvent) =>
                    commit('updateLoaderProgress', {
                        type: 'upload',
                        loaded: progressEvent.loaded,
                        speed: formatFilesize(progressEvent.rate ?? 0),
                        total: progressEvent.total ?? 0,
                    }),
            })
            if (!editorRequests.isCurrent('upload', controller)) return false

            Vue.$toast.success(i18n.t('Editor.SuccessfullySaved', { filename: response.data.item.path }).toString())

            if (payload.restartServiceName === 'klipper') {
                const klipperRestartMethod = rootState.gui?.editor?.klipperRestartMethod ?? 'FIRMWARE_RESTART'
                dispatch('printer/sendGcode', klipperRestartMethod, { root: true })
            } else if (payload.restartServiceName === 'moonraker') {
                // not awaited: a failed restart is not a failed save
                Vue.$socket.request('server.restart').catch(logError)
            } else if (payload.restartServiceName !== null) {
                Vue.$socket.request('machine.services.restart', { service: payload.restartServiceName }).catch(logError)
            }

            // The editor may have been closed or switched to another file while uploading
            const isSameFile = state.filename === filename && state.fileroot === fileroot && state.filepath === filepath
            if (isSameFile) {
                commit('updateLoadedHash', hashEditorContent(payload.content))

                if (payload.restartServiceName !== null) dispatch('close')
            }

            return true
        } catch (error) {
            if (axios.isCancel(error)) return false

            logError(error)
            Vue.$toast.error(i18n.t('Editor.FailedSave', { filename }).toString())

            return false
        } finally {
            if (editorRequests.finish('upload', controller)) {
                commit('resetLoader', 'upload')
            }
        }
    },

    cancelLoad({ commit }, type?: EditorRequestType): void {
        const types: EditorRequestType[] = type ? [type] : ['download', 'upload']

        for (const t of types) {
            editorRequests.abort(t)
            commit('resetLoader', t)
        }
    },

    close({ commit }): void {
        editorRequests.abort('download')
        commit('closeEditor')
        commit('resetLoader', 'download')
    },

    updateSourcecode({ commit }, content: string): void {
        commit('updateSourcecode', content)
    },
}
