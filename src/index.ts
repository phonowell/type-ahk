import { resolve } from 'node:path'
import { fileURLToPath } from 'node:url'
import ts from 'typescript'
import { compileProgram } from './compiler.js'
import type { CompileResult } from './compiler.js'
import { projectPaths } from './frontend/config.js'
import { fromTypeScript } from './frontend/diagnostic.js'
import { compilerOptions } from './frontend/program.js'

export type { Diagnostic, SourceMapping } from './diagnostic.js'
export type { CompileResult } from './compiler.js'
const nativeDeclarations = fileURLToPath(new URL('../types/ahk.d.ts', import.meta.url))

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
  const config = projectPaths(path, ts.sys, project)
  if (config.errors.length) return { ok: false, diagnostics: config.errors.map(fromTypeScript) }
  const program = ts.createProgram([path], compilerOptions(nativeDeclarations, config.paths))
  const outputPath = output === undefined ? path.replace(/\.ts$/, '.ahk') : resolve(output)
  return compileProgram(path, outputPath, { program, files: ts.sys, nativeDeclarations, moduleFiles: config.moduleFiles }, sourceMap)
}
