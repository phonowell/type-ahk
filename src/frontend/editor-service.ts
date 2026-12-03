import ts from 'typescript'
import { jsonEditorView } from './json-modules.js'
import { virtualEnvironment } from './virtual-program.js'

export function editorService(
  entry: string, root: string, input: ReadonlyMap<string, string>,
  libraryDirectory: string, nativeDeclarations: string, links?: ReadonlyMap<string, string>, configPath?: string,
) {
  const { files, options, host } = virtualEnvironment(entry, root, input, libraryDirectory, nativeDeclarations, links, configPath)
  const jsonViews = new Map<string, ReturnType<typeof jsonEditorView>>()
  const json = (file: string) => {
    if (!file.endsWith('.json')) return
    const existing = jsonViews.get(file)
    if (existing) return existing
    const source = files.readFile(file)
    if (source === undefined) return
    const view = jsonEditorView(file, source.replace(/\r\n?/g, '\n'))
    jsonViews.set(file, view)
    return view
  }
  const service = ts.createLanguageService({
    ...host,
    getCompilationSettings: () => options,
    getScriptFileNames: () => [...input.keys()].filter((file) => file.startsWith(root + '/') && file.endsWith('.ts')),
    getScriptVersion: () => '0',
    getScriptKind(file) {
      return json(file)?.offset ? ts.ScriptKind.TS : ts.ScriptKind.Unknown
    },
    getScriptSnapshot(file) {
      const view = json(file)
      if (view) return ts.ScriptSnapshot.fromString(view.text)
      const source = files.readFile(file)
      if (source === undefined) return undefined
      // CodeMirror measures positions with LF line endings, including for imported files.
      return ts.ScriptSnapshot.fromString(source.replace(/\r\n?/g, '\n'))
    },
  })

  return {
    dispose: () => service.dispose(),
    completion(file: string, position: number) {
      const result = service.getCompletionsAtPosition(file, position, {})
      if (!result) return null
      const span = result.optionalReplacementSpan
      return {
        ...(span && { from: span.start, to: span.start + span.length }),
        options: result.entries.filter((entry) => !entry.hasAction).map((entry) => ({
          label: entry.name,
          sortText: entry.sortText + entry.name,
          ...(entry.insertText && { apply: entry.insertText }),
        })),
      }
    },
    hover(file: string, position: number) {
      const result = service.getQuickInfoAtPosition(file, position)
      if (!result) return null
      return {
        from: result.textSpan.start,
        to: result.textSpan.start + result.textSpan.length,
        signature: ts.displayPartsToString(result.displayParts),
        documentation: ts.displayPartsToString(result.documentation),
      }
    },
    definition(file: string, position: number) {
      return service.getDefinitionAtPosition(file, position)?.map((result) => ({
        file: result.fileName,
        from: Math.max(0, result.textSpan.start - (json(result.fileName)?.offset ?? 0)),
      })) ?? []
    },
  }
}
