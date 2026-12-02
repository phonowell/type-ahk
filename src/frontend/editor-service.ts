import ts from 'typescript'
import { virtualEnvironment } from './virtual-program.js'

export function editorService(
  entry: string, root: string, input: ReadonlyMap<string, string>,
  libraryDirectory: string, nativeDeclarations: string,
) {
  const { files, options, host } = virtualEnvironment(entry, root, input, libraryDirectory, nativeDeclarations)
  const service = ts.createLanguageService({
    ...host,
    getCompilationSettings: () => options,
    getScriptFileNames: () => [...input.keys()].filter((file) => file.startsWith(root + '/') && file.endsWith('.ts')),
    getScriptVersion: () => '0',
    getScriptSnapshot(file) {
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
        from: result.textSpan.start,
      })) ?? []
    },
  }
}
