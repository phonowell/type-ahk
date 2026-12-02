import { autocompletion } from '@codemirror/autocomplete'
import { javascript } from '@codemirror/lang-javascript'
import { json } from '@codemirror/lang-json'
import { lintGutter, setDiagnostics } from '@codemirror/lint'
import { EditorState } from '@codemirror/state'
import { oneDark } from '@codemirror/theme-one-dark'
import { EditorView, hoverTooltip, keymap, tooltips } from '@codemirror/view'
import { basicSetup } from 'codemirror'

export function createEditor(parent, { change, query, navigate }) {
  const view = new EditorView({ parent })
  const projects = new WeakMap()
  let states
  let file

  const typeScript = [
    javascript({ typescript: true }),
    autocompletion({ override: [async (context) => {
      if (!context.explicit && !context.matchBefore(/[\w$.]+/)) return null
      // TypeScript calculates replacement ranges against the document sent to the worker.
      context.addEventListener('abort', () => {}, { onDocChange: true })
      const result = await query('completion', context.pos)
      if (!result?.options.length || context.aborted || context.state.doc !== view.state.doc) return null
      const word = context.state.wordAt(context.pos)
      return {
        from: result.from ?? word?.from ?? context.pos,
        to: result.to ?? word?.to ?? context.pos,
        options: result.options,
      }
    }] }),
    hoverTooltip(async (target, pos) => {
      const doc = target.state.doc
      const info = await query('hover', pos)
      if (!info || doc !== view.state.doc) return null
      return {
        pos: info.from,
        end: info.to,
        above: true,
        create() {
          const dom = document.createElement('div')
          dom.className = 'type-info'
          const signature = document.createElement('code')
          signature.textContent = info.signature
          dom.append(signature)
          if (info.documentation) {
            const documentation = document.createElement('p')
            documentation.textContent = info.documentation
            dom.append(documentation)
          }
          return { dom }
        },
      }
    }, { hideOnChange: true }),
    keymap.of([{ key: 'F12', run(target) {
      const selection = target.state.selection.main
      void query('definition', selection.head).then((result) => {
        if (result && view.state.selection.main.eq(selection)) navigate(result)
      })
      return true
    } }]),
  ]
  const shared = [
    basicSetup, oneDark, lintGutter(), tooltips({ parent: document.body }),
    EditorState.tabSize.of(2),
    EditorView.contentAttributes.of({
      'aria-labelledby': 'language',
      spellcheck: 'false',
      autocapitalize: 'off',
      autocomplete: 'off',
    }),
    EditorView.updateListener.of((update) => {
      if (update.docChanged) change(update.state.doc.toString())
    }),
  ]

  return {
    open(project, name) {
      states?.set(file, view.state)
      if (!projects.has(project)) projects.set(project, new Map())
      states = projects.get(project)
      file = name
      const mode = name.endsWith('.ts') ? typeScript : name.endsWith('.json') ? json() : []
      view.setState(states.get(name) ?? EditorState.create({ doc: project.files[name], extensions: [shared, mode] }))
    },
    reveal(position) {
      view.dispatch({ selection: { anchor: position }, scrollIntoView: true })
      view.focus()
    },
    diagnostics(diagnostics) {
      const { doc } = view.state
      const markers = diagnostics.flatMap(({ file: path, line, column, code, message }) => {
        if (path !== file || !line || line > doc.lines || !column) return []
        const row = doc.line(line)
        const from = Math.min(row.from + column - 1, row.to)
        const to = view.state.wordAt(from)?.to ?? Math.min(from + 1, row.to)
        return [{ from, to, severity: 'error', message: code + ' ' + message }]
      })
      view.dispatch(setDiagnostics(view.state, markers))
    },
  }
}
