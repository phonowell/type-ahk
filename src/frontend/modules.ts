import { extname, relative, dirname } from 'node:path'
import ts from 'typescript'
import { matchesAlias } from './config.js'
import { fail, unsupported } from './diagnostic.js'
import { canonicalPath } from './files.js'
import type { SourceFiles } from './files.js'
import { NativeLibraries } from './libraries.js'
import { nativeModule } from './program.js'

function importTarget(
  statement: ts.ImportDeclaration, program: ts.Program, resolveModule: ts.ModuleResolutionCache,
  libraries: NativeLibraries, files: SourceFiles,
) {
  const { moduleSpecifier, importClause } = statement
  if (!ts.isStringLiteral(moduleSpecifier)) return unsupported(moduleSpecifier)
  if (statement.attributes) return unsupported(statement.attributes)
  const specifier = moduleSpecifier.text
  const relativeImport = /^\.\.?\//.test(specifier)
  const options = program.getCompilerOptions()
  if (specifier !== nativeModule && !relativeImport && !matchesAlias(options.paths, specifier)) {
    return fail(moduleSpecifier, 'Import a local TypeScript module, a relative AutoHotkey library, or type-ahk/ahk.')
  }
  if (importClause?.namedBindings && ts.isNamespaceImport(importClause.namedBindings)) {
    return unsupported(importClause.namedBindings)
  }
  if (specifier === nativeModule || importClause?.isTypeOnly) return
  if (specifier.endsWith('.ahk')) {
    if (!relativeImport) return fail(moduleSpecifier, 'Import handwritten AutoHotkey libraries by relative path.')
    libraries.add(moduleSpecifier, importClause)
    return
  }
  const resolved = ts.resolveModuleName(specifier, statement.getSourceFile().fileName,
    options, files, resolveModule).resolvedModule
  const declaration = resolved && program.getSourceFile(resolved.resolvedFileName)
  if (!declaration || resolved.isExternalLibraryImport || declaration.isDeclarationFile || extname(declaration.fileName) !== '.ts') {
    return fail(moduleSpecifier, 'Runtime imports must resolve to a TypeScript source file.')
  }
  return declaration
}

export function loadModules(entry: ts.SourceFile, program: ts.Program, output: string, files: SourceFiles) {
  const resolutionCache = ts.createModuleResolutionCache(files.getCurrentDirectory(),
    (path) => canonicalPath(path, files.useCaseSensitiveFileNames), program.getCompilerOptions())
  const libraries = new NativeLibraries(program.getTypeChecker(), output, files)
  const order: ts.SourceFile[] = []
  const active: ts.SourceFile[] = []
  const completed = new Set<ts.SourceFile>()

  function visit(file: ts.SourceFile): void {
    active.push(file)
    for (const statement of file.statements) {
      if (!ts.isImportDeclaration(statement)) continue
      const target = importTarget(statement, program, resolutionCache, libraries, files)
      if (!target || completed.has(target)) continue
      const cycleStart = active.indexOf(target)
      if (cycleStart >= 0) {
        const root = dirname(entry.fileName)
        const cycle = [...active.slice(cycleStart), target].map((source) => relative(root, source.fileName))
        fail(statement.moduleSpecifier, `Circular runtime import: ${cycle.join(' → ')}`, 'AHK1002')
      }
      visit(target)
    }
    active.pop()
    completed.add(file)
    order.push(file)
  }

  visit(entry)
  return { modules: order, includes: [...libraries.includes.values()], libraryFunctions: libraries.functions }
}
