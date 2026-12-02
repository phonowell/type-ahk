import { dirname, relative, sep } from 'node:path'
import ts from 'typescript'
import { emit } from './backend/emit.js'
import { CompileError } from './diagnostic.js'
import type { Diagnostic, SourceMapping } from './diagnostic.js'
import { fromTypeScript } from './frontend/diagnostic.js'
import type { SourceFiles } from './frontend/files.js'
import { Lowering } from './frontend/lower.js'
import { loadModules } from './frontend/modules.js'

export type CompileResult =
  | { ok: true; code: string; sourceMap?: readonly SourceMapping[] }
  | { ok: false; diagnostics: readonly Diagnostic[] }

export interface CompilerSession {
  program: ts.Program
  files: SourceFiles
  nativeDeclarations: string
  configErrors?: readonly ts.Diagnostic[]
}

export function compileProgram(
  path: string, outputPath: string, session: CompilerSession, includeMap = false,
): CompileResult {
  const { program, files, nativeDeclarations, configErrors } = session
  if (configErrors?.length) return { ok: false, diagnostics: configErrors.map(fromTypeScript) }
  const errors = ts.getPreEmitDiagnostics(program).filter(({ category }) => category === ts.DiagnosticCategory.Error)
  if (errors.length) return { ok: false, diagnostics: errors.map(fromTypeScript) }

  const source = program.getSourceFile(path)
  if (!source) {
    return { ok: false, diagnostics: [{ code: 'AHK1004', file: path, message: 'Entry file could not be read.' }] }
  }

  const checker = program.getTypeChecker()
  try {
    const { modules, dependencies, includes, libraryFunctions } = loadModules(source, program, outputPath, files)
    const lowering = new Lowering(
      checker, libraryFunctions, nativeDeclarations, files.useCaseSensitiveFileNames,
      (file) => program.isSourceFileDefaultLibrary(file),
    )
    const root = dirname(path)
    const statements = lowering.modules(modules, dependencies, (file) => relative(root, file).split(sep).join('/'))
    const { code, sourceMap } = emit({ includes, statements, runtime: lowering.runtime }, includeMap)
    if (!sourceMap) return { ok: true, code }
    const base = dirname(outputPath)
    return { ok: true, code, sourceMap: sourceMap.map((entry) => ({
      ...entry, file: relative(base, entry.file).split(sep).join('/'),
    })) }
  } catch (error) {
    if (error instanceof CompileError) return { ok: false, diagnostics: [error.diagnostic] }
    throw error
  }
}
