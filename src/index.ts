import ts from 'typescript'
import type { CompileResult } from './compiler.js'
import { compileFromFiles } from './disk-compiler.js'
import type { CompileOptions } from './disk-compiler.js'
import { bundleJavaScript } from './javascript-bundle.js'

export type { Diagnostic, SourceMapping } from './diagnostic.js'
export type { CompileResult } from './compiler.js'
export type { CompileOptions } from './disk-compiler.js'

export function compile(options: CompileOptions): CompileResult {
  return compileFromFiles(options, ts.sys, bundleJavaScript)
}
