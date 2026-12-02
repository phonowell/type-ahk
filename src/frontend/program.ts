import { normalize, resolve } from 'node:path'
import { fileURLToPath } from 'node:url'
import ts from 'typescript'

export const nativeModule = 'type-ahk/ahk'
export const nativeDeclarations = fileURLToPath(new URL('../../types/ahk.d.ts', import.meta.url))

export function canonicalPath(path: string): string {
  const normalized = normalize(path)
  return ts.sys.useCaseSensitiveFileNames ? normalized : normalized.toLowerCase()
}

export function createProgram(entry: string): ts.Program {
  return ts.createProgram([resolve(entry)], {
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
    noUncheckedSideEffectImports: true,
    paths: { [nativeModule]: [nativeDeclarations] },
  })
}
