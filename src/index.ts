import { resolve } from 'node:path'
import ts from 'typescript'
import { emit } from './backend/emit.js'
import { CompileError } from './diagnostic.js'
import type { Diagnostic } from './diagnostic.js'
import { fromTypeScript } from './frontend/diagnostic.js'
import { Lowering } from './frontend/lower.js'
import { orderModules } from './frontend/modules.js'
import { createProgram } from './frontend/program.js'

export type { Diagnostic } from './diagnostic.js'

export interface CompileOptions {
  entry: string
}

export type CompileResult =
  | { ok: true; code: string }
  | { ok: false; diagnostics: readonly Diagnostic[] }

export function compile({ entry }: CompileOptions): CompileResult {
  const path = resolve(entry)
  if (!path.endsWith('.ts') || path.endsWith('.d.ts')) {
    return { ok: false, diagnostics: [{ code: 'AHK1004', file: path, message: 'Expected a .ts source file.' }] }
  }
  const program = createProgram(path)
  const errors = ts.getPreEmitDiagnostics(program).filter(({ category }) => category === ts.DiagnosticCategory.Error)
  if (errors.length) return { ok: false, diagnostics: errors.map(fromTypeScript) }

  const source = program.getSourceFile(path)
  if (!source) {
    return { ok: false, diagnostics: [{ code: 'AHK1004', file: path, message: 'Entry file could not be read.' }] }
  }

  const checker = program.getTypeChecker()
  try {
    const lowering = new Lowering(checker)
    const statements = orderModules(source, program).flatMap((module) => lowering.module(module))
    return { ok: true, code: emit(statements) }
  } catch (error) {
    if (error instanceof CompileError) return { ok: false, diagnostics: [error.diagnostic] }
    throw error
  }
}
