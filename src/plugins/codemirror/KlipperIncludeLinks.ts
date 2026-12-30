import { Decoration, EditorView, MatchDecorator, ViewPlugin, hoverTooltip } from '@codemirror/view'
import { Prec } from '@codemirror/state'
import i18n from '@/plugins/i18n'
import { includePattern, resolveIncludePath } from './configIncludes'
import { klipperDocsBaseTheme } from './KlipperDocsTooltip'

export function KlipperIncludeLinks(
    open: (path: string) => void,
    directory: string,
    availableFiles: ReadonlySet<string>
) {
    const matcher = new MatchDecorator({
        regexp: includePattern,
        decorate: (add, from, _to, match) => {
            const path = match[1].trim()
            const resolvedPath = resolveIncludePath(directory, path)
            if (!resolvedPath || !availableFiles.has(resolvedPath)) return
            const start = from + match[0].indexOf(match[1]) + match[1].indexOf(path)
            add(
                start,
                start + path.length,
                Decoration.mark({
                    class: 'cm-include-link',
                    attributes: { 'data-include': path },
                })
            )
        },
    })
    const tooltip = hoverTooltip((view, pos) => {
        const line = view.state.doc.lineAt(pos)
        for (const match of line.text.matchAll(includePattern)) {
            const path = match[1].trim()
            const resolvedPath = resolveIncludePath(directory, path)
            if (!resolvedPath || !availableFiles.has(resolvedPath)) continue
            const start = line.from + match.index + match[0].indexOf(match[1]) + match[1].indexOf(path)
            if (pos < start || pos > start + path.length) continue
            return {
                pos: start,
                end: start + path.length,
                above: true,
                arrow: true,
                create() {
                    const div = document.createElement('div')
                    div.className = 'cm-tooltip-klipper-docs'
                    div.innerHTML = i18n.t('Editor.OpenInclude', { file: '<a></a>' }).toString()
                    const anchor = div.querySelector('a') ?? div.appendChild(document.createElement('a'))
                    anchor.textContent = path
                    anchor.addEventListener('mousedown', (event) => event.preventDefault())
                    anchor.addEventListener('click', (event) => {
                        event.preventDefault()
                        open(path)
                    })
                    return { dom: div }
                },
            }
        }
        return null
    })
    const link = (event: Event) => (event.target as HTMLElement).closest<HTMLElement>('.cm-include-link')
    return [
        ViewPlugin.define(
            (view) => ({
                decorations: matcher.createDeco(view),
                update(update) {
                    this.decorations = matcher.updateDeco(update, this.decorations)
                },
            }),
            { decorations: (value) => value.decorations }
        ),
        Prec.highest(
            EditorView.domEventHandlers({
                mousedown(event) {
                    if (!link(event) || (!event.ctrlKey && !event.metaKey) || event.shiftKey || event.button !== 0)
                        return false
                    event.preventDefault()
                    return true
                },
                click(event) {
                    const target = link(event)
                    if (!target || (!event.ctrlKey && !event.metaKey) || event.shiftKey || event.button !== 0)
                        return false
                    event.preventDefault()
                    open(target.dataset.include!)
                    return true
                },
            })
        ),
        tooltip,
        Prec.highest(klipperDocsBaseTheme),
        EditorView.baseTheme({ '.cm-include-link': { textDecoration: 'underline' } }),
    ]
}
