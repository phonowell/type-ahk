import { dirname, relative, sep } from 'node:path'
import ts from 'typescript'
import { emit } from './backend/emit.js'
import { call, name } from './ahk.js'
import type { Statement } from './ahk.js'
import { CompileError } from './diagnostic.js'
import type { Diagnostic, SourceMapping } from './diagnostic.js'
import { fromTypeScript } from './frontend/diagnostic.js'
import type { SourceFiles } from './frontend/files.js'
import type { BundleJavaScript } from './frontend/javascript-imports.js'
import { readJsonModule } from './frontend/json-modules.js'
import { Lowering } from './frontend/lower.js'
import { loadModules } from './frontend/modules.js'

export type CompileResult =
  | { ok: true; code: string; sourceMap?: readonly SourceMapping[]; javaScriptPackages?: true }
  | { ok: false; diagnostics: readonly Diagnostic[] }

export interface CompilerSession {
  program: ts.Program
  host?: ts.CompilerHost
  files: SourceFiles
  nativeDeclarations: string
  configErrors?: readonly ts.Diagnostic[]
  moduleFiles(): readonly string[]
  bundleJavaScript?: BundleJavaScript
  bundleWebView?(pages: readonly ts.StringLiteralLike[]): string
}

export function compileProgram(
  path: string, outputPath: string, session: CompilerSession, includeMap = false,
): CompileResult {
  const { files, nativeDeclarations, configErrors } = session
  if (configErrors?.length) return { ok: false, diagnostics: configErrors.map(fromTypeScript) }
  try {
    let program = session.program
    let moduleFiles: readonly string[] | undefined
    let loaded: ReturnType<typeof loadModules>
    for (;;) {
      const syntaxErrors = program.getSyntacticDiagnostics().filter(({ category }) => category === ts.DiagnosticCategory.Error)
      if (syntaxErrors.length) return { ok: false, diagnostics: syntaxErrors.map(fromTypeScript) }
      for (const file of program.getSourceFiles()) {
        if (file.fileName.endsWith('.json')) readJsonModule(file)
      }
      const errors = ts.getPreEmitDiagnostics(program).filter(({ category }) => category === ts.DiagnosticCategory.Error)
      if (errors.length) return { ok: false, diagnostics: errors.map(fromTypeScript) }
      const source = program.getSourceFile(path)
      if (!source) {
        return { ok: false, diagnostics: [{ code: 'AHK1004', file: path, message: 'Entry file could not be read.' }] }
      }
      loaded = loadModules(source, program, outputPath, files, () => moduleFiles ??= session.moduleFiles(), !!session.bundleJavaScript)
      if (!loaded.additionalRoots) break
      program = ts.createProgram({
        rootNames: [...program.getRootFileNames(), ...loaded.additionalRoots],
        options: program.getCompilerOptions(), oldProgram: program,
        ...(session.host && { host: session.host }),
      })
    }
    const { graph, includes, libraryFunctions, javaScript } = loaded
    const lowering = new Lowering(
      program.getTypeChecker(), libraryFunctions, nativeDeclarations, files.useCaseSensitiveFileNames,
      (file) => program.isSourceFileDefaultLibrary(file),
    )
    const root = files.realpath?.(dirname(path)) ?? dirname(path)
    const statements = lowering.modules(graph, (file) =>
      relative(root, files.realpath?.(file) ?? file).split(sep).join('/'))
    if (javaScript.length) {
      const bundle = session.bundleJavaScript!(javaScript)
      const payload: Statement = {
        kind: 'function', name: 'ts_runtime_jsModuleSource', parameters: [], globals: [], body: [{
          kind: 'return', value: {
            kind: 'array', elements: (bundle.match(/[\s\S]{1,2048}/gu) ?? []).map(value => ({ kind: 'string', value })),
          },
        }],
      }
      const wrappers = javaScript.map(({ alias }): Statement => ({
        kind: 'function', name: alias, parameters: [], rest: 'arguments', globals: [], body: [{
          kind: 'return', value: call(name('ts_runtime_callJavaScript'), [
            { kind: 'string', value: alias }, name('arguments'),
          ]),
        }],
      }))
      lowering.runtime.add('javascriptBridge')
      statements.unshift(payload, ...wrappers)
    }
    const rendered = emit({ includes, statements, runtime: lowering.runtime }, includeMap)
    let code = rendered.code
    const { sourceMap } = rendered
    if (lowering.webViewPages.length) {
      if (!session.bundleWebView) {
        const page = lowering.webViewPages[0]!
        return { ok: false, diagnostics: [fromTypeScript({
          file: page.getSourceFile(), start: page.getStart(), length: page.getWidth(),
          category: ts.DiagnosticCategory.Error, code: 0, messageText: 'Build WebView pages with the type-ahk CLI.',
        })] }
      }
      code += '\n' + session.bundleWebView(lowering.webViewPages) + '\n'
    }
    const companion = javaScript.length ? { javaScriptPackages: true as const } : {}
    if (!sourceMap) return { ok: true, code, ...companion }
    const base = dirname(outputPath)
    return { ok: true, code, ...companion, sourceMap: sourceMap.map((entry) => ({
      ...entry, file: relative(base, entry.file).split(sep).join('/'),
    })) }
  } catch (error) {
    if (error instanceof CompileError) return { ok: false, diagnostics: [error.diagnostic] }
    throw error
  }
}
