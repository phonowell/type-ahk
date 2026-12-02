import { resolve } from 'node:path'
import { compileProgram } from './compiler.js'
import type { CompileResult } from './compiler.js'

export type { Diagnostic, SourceMapping } from './diagnostic.js'
export type { CompileResult } from './compiler.js'

export interface CompileOptions {
  entry: string
  output?: string
  sourceMap?: boolean
  project?: string
}

export function compile({ entry, output, sourceMap = false, project }: CompileOptions): CompileResult {
  const path = resolve(entry)
  if (!path.endsWith('.ts') || path.endsWith('.d.ts')) {
    return { ok: false, diagnostics: [{ code: 'AHK1004', file: path, message: 'Expected a .ts source file.' }] }
  }
  const outputPath = output === undefined ? path.replace(/\.ts$/, '.ahk') : resolve(output)
  return compileProgram(path, outputPath, { sourceMap, ...(project === undefined ? {} : { project }) })
}
