import { basename, dirname, normalize } from 'node:path'
import { fileURLToPath } from 'node:url'
import ts from 'typescript'

export const nativeModule = 'type-ahk/ahk'
export const nativeDeclarations = fileURLToPath(new URL('../../types/ahk.d.ts', import.meta.url))

export function canonicalPath(path: string): string {
  const normalized = normalize(path)
  return ts.sys.useCaseSensitiveFileNames ? normalized : normalized.toLowerCase()
}

export function createProgram(entry: string, source?: string, paths?: ts.CompilerOptions['paths']): ts.Program {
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
  if (source === undefined) return ts.createProgram([entry], options)

  const host = ts.createCompilerHost(options)
  const entryPath = canonicalPath(entry)
  const declarationsPath = canonicalPath(nativeDeclarations)
  const libraryDirectory = canonicalPath(dirname(host.getDefaultLibFileName(options)))
  const isLibrary = (path: string) => path === declarationsPath ||
    (dirname(path) === libraryDirectory && /^lib\.[\w.]+\.d\.ts$/.test(basename(path)))
  host.fileExists = (file) => {
    const path = canonicalPath(file)
    return path === entryPath || (isLibrary(path) && ts.sys.fileExists(file))
  }
  host.readFile = (file) => {
    const path = canonicalPath(file)
    if (path === entryPath) return source
    return isLibrary(path) ? ts.sys.readFile(file) : undefined
  }
  return ts.createProgram([entry], options, host)
}
