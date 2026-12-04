import { resolve } from 'node:path'
import { fileURLToPath } from 'node:url'
import ts from 'typescript'
import { compileProgram } from './compiler.js'
import type { CompileResult } from './compiler.js'
import { projectPaths } from './frontend/config.js'
import { fromTypeScript } from './frontend/diagnostic.js'
import type { SourceFiles } from './frontend/files.js'
import type { BundleJavaScript } from './frontend/javascript-imports.js'
import { withJsonModules } from './frontend/json-modules.js'
import { compilerOptions } from './frontend/program.js'
import { bundleWebView } from './webview-bundle.js'

export const nativeDeclarations = fileURLToPath(new URL('../types/ahk.d.ts', import.meta.url))

export interface CompileOptions {
  entry: string
  output?: string
  sourceMap?: boolean
  nativeNumbers?: boolean
  project?: string
}

export function compileFromFiles(
  { entry, output, sourceMap = false, nativeNumbers = false, project }: CompileOptions, files: SourceFiles, bundleJavaScript?: BundleJavaScript,
): CompileResult {
  const path = resolve(entry)
  if (!path.endsWith('.ts') || path.endsWith('.d.ts')) {
    return { ok: false, diagnostics: [{ code: 'AHK1004', file: path, message: 'Expected a .ts source file.' }] }
  }
  const config = projectPaths(path, files, project)
  if (config.errors.length) return { ok: false, diagnostics: config.errors.map(fromTypeScript) }
  const options = compilerOptions(nativeDeclarations, config.paths)
  const diskHost = ts.createCompilerHost(options, true)
  const { useCaseSensitiveFileNames, ...io } = files
  Object.assign(diskHost, io, { useCaseSensitiveFileNames: () => useCaseSensitiveFileNames })
  const host = withJsonModules(diskHost)
  const program = ts.createProgram([path], options, host)
  const outputPath = output === undefined ? path.replace(/\.ts$/, '.ahk') : resolve(output)
  return compileProgram(path, outputPath, {
    program, host, files, nativeDeclarations, nativeNumbers, moduleFiles: config.moduleFiles,
    ...(bundleJavaScript && { bundleJavaScript, bundleWebView }),
  }, sourceMap)
}
