import ts from 'typescript'
import { emit } from './backend/emit.js'
import { CompileError } from './diagnostic.js'
import type { Diagnostic } from './diagnostic.js'
import { fromTypeScript } from './frontend/diagnostic.js'
import { Lowering } from './frontend/lower.js'
import { loadModules } from './frontend/modules.js'
import { createProgram } from './frontend/program.js'

export type CompileResult =
  | { ok: true; code: string }
  | { ok: false; diagnostics: readonly Diagnostic[] }

export function compileProgram(path: string, outputPath: string, input?: string): CompileResult {
  const program = createProgram(path, input)
  const errors = ts.getPreEmitDiagnostics(program).filter(({ category }) => category === ts.DiagnosticCategory.Error)
  if (errors.length) return { ok: false, diagnostics: errors.map(fromTypeScript) }

  const source = program.getSourceFile(path)
  if (!source) {
    return { ok: false, diagnostics: [{ code: 'AHK1004', file: path, message: 'Entry file could not be read.' }] }
  }

  const checker = program.getTypeChecker()
  try {
    const { modules, includes, libraryFunctions } = loadModules(source, program, outputPath)
    const lowering = new Lowering(checker, libraryFunctions)
    const statements = modules.flatMap((module) => lowering.module(module))
    return { ok: true, code: emit({ includes, statements, runtime: lowering.runtime }) }
  } catch (error) {
    if (error instanceof CompileError) return { ok: false, diagnostics: [error.diagnostic] }
    throw error
  }
}
