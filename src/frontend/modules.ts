import { extname, relative, dirname } from 'node:path'
import ts from 'typescript'
import { fail, unsupported } from './diagnostic.js'
import { nativeModule } from './program.js'

function importTarget(statement: ts.ImportDeclaration, program: ts.Program, resolveModule: ts.ModuleResolutionCache) {
  const { moduleSpecifier, importClause } = statement
  if (!ts.isStringLiteral(moduleSpecifier)) return unsupported(moduleSpecifier)
  if (statement.attributes) return unsupported(statement.attributes)
  const specifier = moduleSpecifier.text
  if (specifier !== nativeModule && !/^\.\.?\//.test(specifier)) {
    return fail(moduleSpecifier, 'Import a relative TypeScript module or type-ahk/ahk.')
  }
  if (importClause?.namedBindings && ts.isNamespaceImport(importClause.namedBindings)) {
    return unsupported(importClause.namedBindings)
  }
  if (specifier === nativeModule || importClause?.isTypeOnly) return
  const resolved = ts.resolveModuleName(specifier, statement.getSourceFile().fileName,
    program.getCompilerOptions(), ts.sys, resolveModule).resolvedModule
  const declaration = resolved && program.getSourceFile(resolved.resolvedFileName)
  if (!declaration || declaration.isDeclarationFile || extname(declaration.fileName) !== '.ts') {
    return fail(moduleSpecifier, 'Runtime imports must resolve to a TypeScript source file.')
  }
  return declaration
}

export function orderModules(entry: ts.SourceFile, program: ts.Program): ts.SourceFile[] {
  const resolutionCache = ts.createModuleResolutionCache(ts.sys.getCurrentDirectory(),
    (path) => ts.sys.useCaseSensitiveFileNames ? path : path.toLowerCase(), program.getCompilerOptions())
  const order: ts.SourceFile[] = []
  const active: ts.SourceFile[] = []
  const completed = new Set<ts.SourceFile>()

  function visit(file: ts.SourceFile): void {
    active.push(file)
    for (const statement of file.statements) {
      if (!ts.isImportDeclaration(statement)) continue
      const target = importTarget(statement, program, resolutionCache)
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
  return order
}
