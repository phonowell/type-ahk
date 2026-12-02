import { dirname } from 'node:path'
import { fileURLToPath } from 'node:url'
import ts from 'typescript'
import { projectFiles } from './files.js'
import type { SourceFiles } from './files.js'

export const nativeModule = 'type-ahk/ahk'
export const nativeDeclarations = fileURLToPath(new URL('../../types/ahk.d.ts', import.meta.url))

export function createProgram(
  entry: string, input?: ReadonlyMap<string, string>, paths?: ts.CompilerOptions['paths'],
): { program: ts.Program; files: SourceFiles } {
  const options: ts.CompilerOptions = {
    target: ts.ScriptTarget.ES2022,
    module: ts.ModuleKind.ESNext,
    moduleResolution: ts.ModuleResolutionKind.Bundler,
    lib: ['lib.es2022.d.ts'],
    types: [],
    moduleDetection: ts.ModuleDetectionKind.Force,
    strict: true,
    verbatimModuleSyntax: true,
    noEmit: true,
    allowImportingTsExtensions: true,
    allowArbitraryExtensions: true,
    noUncheckedSideEffectImports: true,
    paths: { ...paths, [nativeModule]: [nativeDeclarations] },
  }
  if (input === undefined) return { program: ts.createProgram([entry], options), files: ts.sys }

  const host = ts.createCompilerHost(options)
  const files = projectFiles(input, dirname(host.getDefaultLibFileName(options)), nativeDeclarations)
  Object.assign(host, files, { getDirectories: () => [], readDirectory: () => [] })
  return { program: ts.createProgram([entry], options, host), files }
}
