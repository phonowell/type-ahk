import ts from 'typescript'

export const nativeModule = 'type-ahk/ahk'

export function compilerOptions(nativeDeclarations: string, paths?: ts.CompilerOptions['paths']): ts.CompilerOptions {
  return {
    target: ts.ScriptTarget.ES2024,
    module: ts.ModuleKind.ESNext,
    moduleResolution: ts.ModuleResolutionKind.Bundler,
    lib: ['lib.es2022.d.ts', 'lib.es2023.array.d.ts', 'lib.es2023.collection.d.ts', 'lib.es2023.intl.d.ts', 'lib.es2024.regexp.d.ts', 'lib.es2024.string.d.ts',
      'lib.es2024.promise.d.ts', 'lib.es2024.object.d.ts', 'lib.es2024.collection.d.ts', 'lib.es2024.arraybuffer.d.ts',
      'lib.es2024.sharedmemory.d.ts', 'lib.esnext.disposable.d.ts', 'lib.esnext.decorators.d.ts'],
    types: [],
    moduleDetection: ts.ModuleDetectionKind.Force,
    strict: true,
    verbatimModuleSyntax: true,
    noEmit: true,
    allowJs: true,
    allowImportingTsExtensions: true,
    allowArbitraryExtensions: true,
    resolveJsonModule: true,
    noUncheckedSideEffectImports: true,
    paths: { ...paths, [nativeModule]: [nativeDeclarations] },
  }
}
