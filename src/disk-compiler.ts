import { resolve } from 'node:path'
import { fileURLToPath } from 'node:url'
import ts from 'typescript'
import type { DemandTrace } from './frontend/intrinsic-demand.js'
import { compileProgram } from './compiler.js'
import type { CompileResult } from './compiler.js'
import { projectPaths } from './frontend/config.js'
import { fromTypeScript } from './frontend/diagnostic.js'
import type { SourceFiles } from './frontend/files.js'
import { javaScriptGrammar, type JavaScriptSourceType } from './frontend/javascript-grammar.js'
import type { BundleJavaScript } from './frontend/javascript-imports.js'
import { withUnicodeIdentifiers } from './frontend/unicode-identifiers.js'
import { withJsonModules } from './frontend/json-modules.js'
import { compilerOptions } from './frontend/program.js'
import { bundleWebView } from './webview-bundle.js'

export const nativeDeclarations = fileURLToPath(new URL('../types/ahk.d.ts', import.meta.url))

export interface CompileOptions {
  entry: string
  output?: string
  sourceMap?: boolean
  project?: string
  javaScriptSourceType?: JavaScriptSourceType
}

export function compileFromFiles(
  { entry, output, sourceMap = false, project, javaScriptSourceType }: CompileOptions,
  files: SourceFiles, bundleJavaScript?: BundleJavaScript, report?: (trace: DemandTrace) => void,
): CompileResult {
  const path = resolve(entry)
  if (javaScriptSourceType && /\.[cm]?js$/.test(path)) {
    const text = files.readFile(path)
    if (text !== undefined) {
      const grammar = javaScriptGrammar(path, text, javaScriptSourceType)
      if (typeof grammar !== 'string') return { ok: false, diagnostics: [grammar] }
      if (grammar !== text) {
        const original = files
        files = { ...original, readFile: name => resolve(name) === path ? grammar : original.readFile(name) }
      }
    }
  } else if (!path.endsWith('.ts') || path.endsWith('.d.ts')) {
    return { ok: false, diagnostics: [{ code: 'AHK1004', file: path, message: 'Expected a .ts source file.' }] }
  }
  const config = projectPaths(path, files, project)
  if (config.errors.length) return { ok: false, diagnostics: config.errors.map(fromTypeScript) }
  const options = compilerOptions(nativeDeclarations, config.paths)
  if (javaScriptSourceType === 'script') {
    options.moduleDetection = ts.ModuleDetectionKind.Legacy
    // Script declarations can shadow configurable global names. TypeScript
    // otherwise reports collisions inside its own ambient library files.
    options.skipDefaultLibCheck = true
  }
  const diskHost = ts.createCompilerHost(options, true)
  const { useCaseSensitiveFileNames, ...io } = files
  Object.assign(diskHost, io, { useCaseSensitiveFileNames: () => useCaseSensitiveFileNames })
  const host = withJsonModules(withUnicodeIdentifiers(diskHost, javaScriptSourceType))
  const program = ts.createProgram([path], options, host)
  const outputPath = output === undefined ? path.replace(/\.(?:ts|[cm]?js)$/, '.ahk') : resolve(output)
  return compileProgram(path, outputPath, {
    program, host, files, nativeDeclarations, javaScriptSourceType, moduleFiles: config.moduleFiles,
    ...(bundleJavaScript && { bundleJavaScript, bundleWebView }),
  }, sourceMap, report)
}
