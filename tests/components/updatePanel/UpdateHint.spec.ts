// @vitest-environment jsdom
import { describe, expect, it, vi } from 'vitest'
import UpdateHint from '@/components/panels/Machine/UpdatePanel/UpdateHint.vue'
import UpdateHintAll from '@/components/panels/Machine/UpdatePanel/UpdateHintAll.vue'
import { netStatus } from '../../store/server/updateManager/fixtures'

// the build type check resolves .vue files with a generic shim, so the used members are typed here
interface HintInstance {
    checkboxUpdateQuestion: boolean
    $on(event: string, callback: (...args: unknown[]) => void): void
    $destroy(): void
}

interface UpdateHintInstance extends HintInstance {
    doUpdate(): void
}

interface UpdateHintAllInstance extends HintInstance {
    updateAll(): void
}

/** Confirms the risks and collects the events of the dialog */
const prepare = (hint: HintInstance, startEvent: string) => {
    const onStart = vi.fn()
    const onInput = vi.fn()
    hint.$on(startEvent, onStart)
    hint.$on('input', onInput)
    hint.checkboxUpdateQuestion = true

    return { onStart, onInput }
}

describe('UpdateHint', () => {
    it('starts the update, closes the dialog and resets the confirmation', () => {
        const hint = new UpdateHint({
            propsData: { value: true, repo: netStatus('mainsail') },
        }) as unknown as UpdateHintInstance
        const { onStart, onInput } = prepare(hint, 'do-update')

        hint.doUpdate()

        expect(onStart).toHaveBeenCalledTimes(1)
        expect(onInput).toHaveBeenCalledWith(false)
        expect(hint.checkboxUpdateQuestion).toBe(false)
        hint.$destroy()
    })
})

describe('UpdateHintAll', () => {
    it('starts the update, closes the dialog and resets the confirmation', () => {
        const hint = new UpdateHintAll({ propsData: { value: true } }) as unknown as UpdateHintAllInstance
        const { onStart, onInput } = prepare(hint, 'update-all')

        hint.updateAll()

        expect(onStart).toHaveBeenCalledTimes(1)
        expect(onInput).toHaveBeenCalledWith(false)
        expect(hint.checkboxUpdateQuestion).toBe(false)
        hint.$destroy()
    })
})
