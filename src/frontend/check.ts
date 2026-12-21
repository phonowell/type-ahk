import ts from 'typescript'
import { fromTypeScript } from './diagnostic.js'
import type { SourceFiles } from './files.js'
import type { BundleJavaScript } from './javascript-imports.js'
import { readJsonModule } from './json-modules.js'
import { loadModules } from './modules.js'
import { literalFunctions } from './literal-functions.js'
import type { JavaScriptSourceType } from './javascript-grammar.js'

export interface CompilerSession {
  program: ts.Program
  host: ts.CompilerHost
  files: SourceFiles
  nativeDeclarations: string
  nativeNumbers?: boolean
  javaScriptSourceType?: JavaScriptSourceType | undefined
  configErrors?: readonly ts.Diagnostic[]
  moduleFiles(): readonly string[]
  bundleJavaScript?: BundleJavaScript
  bundleWebView?(pages: readonly ts.StringLiteralLike[]): string
}

export function checkProgram(path: string, outputPath: string, session: CompilerSession) {
  const { files, configErrors } = session
  if (configErrors?.length) return { ok: false as const, diagnostics: configErrors.map(fromTypeScript) }
  let program = session.program
  let moduleFiles: readonly string[] | undefined
  for (;;) {
    const syntaxErrors = program.getSyntacticDiagnostics().filter(({ category }) => category === ts.DiagnosticCategory.Error)
    if (syntaxErrors.length) return { ok: false as const, diagnostics: syntaxErrors.map(fromTypeScript) }
    for (const file of program.getSourceFiles()) {
      if (file.fileName.endsWith('.json')) readJsonModule(file)
    }
    const errors = ts.getPreEmitDiagnostics(program).filter(({ category }) => category === ts.DiagnosticCategory.Error)
    if (errors.length) return { ok: false as const, diagnostics: errors.map(fromTypeScript) }
    const source = program.getSourceFile(path)
    if (!source) {
      return { ok: false as const, diagnostics: [{ code: 'AHK1004', file: path, message: 'Entry file could not be read.' }] }
    }
    const loaded = loadModules(source, program, outputPath, files, () => moduleFiles ??= session.moduleFiles(), !!session.bundleJavaScript,
      session.javaScriptSourceType !== undefined)
    if (!loaded.additionalRoots) {
      const functions = literalFunctions(program, session.host, loaded.graph.modules)
      return { ok: true as const, ...loaded, functions }
    }
    program = ts.createProgram({
      rootNames: [...program.getRootFileNames(), ...loaded.additionalRoots],
      options: program.getCompilerOptions(), oldProgram: program,
      host: session.host,
    })
  }
}
