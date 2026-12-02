import { extname, relative, dirname } from 'node:path'
import ts from 'typescript'
import { matchesAlias } from './config.js'
import { fail, unsupported } from './diagnostic.js'
import { canonicalPath } from './files.js'
import type { SourceFiles } from './files.js'
import { NativeLibraries } from './libraries.js'
import { nativeModule } from './program.js'

export interface ModuleGraph {
  entry: ts.SourceFile
  modules: readonly ts.SourceFile[]
  dependencies: ReadonlyMap<ts.SourceFile, readonly ts.SourceFile[]>
  dynamicImports: ReadonlyMap<ts.CallExpression, ts.SourceFile>
}

function isTypeOnly(statement: ts.ImportDeclaration | ts.ExportDeclaration): boolean {
  const clause = ts.isImportDeclaration(statement) ? statement.importClause : statement
  if (clause?.isTypeOnly) return true
  const bindings = ts.isImportDeclaration(statement) ? statement.importClause?.namedBindings : statement.exportClause
  if (ts.isImportDeclaration(statement) && statement.importClause?.name) return false
  return !!bindings && (ts.isNamedImports(bindings) || ts.isNamedExports(bindings)) &&
    bindings.elements.length > 0 && bindings.elements.every((member) => member.isTypeOnly)
}

function moduleTarget(
  statement: ts.ImportDeclaration | ts.ExportDeclaration,
  program: ts.Program, resolveModule: ts.ModuleResolutionCache,
  libraries: NativeLibraries, files: SourceFiles,
) {
  const { moduleSpecifier } = statement
  if (!moduleSpecifier) return
  if (!ts.isStringLiteral(moduleSpecifier)) return unsupported(moduleSpecifier)
  if (statement.attributes) return unsupported(statement.attributes)
  const specifier = moduleSpecifier.text
  const relativeImport = /^\.\.?\//.test(specifier)
  const options = program.getCompilerOptions()
  if (specifier !== nativeModule && !relativeImport && !matchesAlias(options.paths, specifier)) {
    return fail(moduleSpecifier, 'Import a local TypeScript module, a relative AutoHotkey library, or type-ahk/ahk.')
  }
  if (specifier === nativeModule || isTypeOnly(statement)) return
  if (specifier.endsWith('.ahk')) {
    if (!relativeImport) return fail(moduleSpecifier, 'Import handwritten AutoHotkey libraries by relative path.')
    if (ts.isExportDeclaration(statement)) return fail(moduleSpecifier, 'Import native functions by name before re-exporting them.')
    libraries.add(moduleSpecifier, statement.importClause)
    return
  }
  return localModule(moduleSpecifier, program, resolveModule, files)
}

function localModule(
  specifier: ts.StringLiteralLike, program: ts.Program, resolveModule: ts.ModuleResolutionCache, files: SourceFiles,
): ts.SourceFile {
  const resolved = ts.resolveModuleName(specifier.text, specifier.getSourceFile().fileName,
    program.getCompilerOptions(), files, resolveModule).resolvedModule
  const declaration = resolved && program.getSourceFile(resolved.resolvedFileName)
  if (!declaration || resolved.isExternalLibraryImport || declaration.isDeclarationFile || extname(declaration.fileName) !== '.ts') {
    return fail(specifier, 'Runtime imports must resolve to a TypeScript source file.')
  }
  return declaration
}

export function loadModules(entry: ts.SourceFile, program: ts.Program, output: string, files: SourceFiles) {
  const resolutionCache = ts.createModuleResolutionCache(files.getCurrentDirectory(),
    (path) => canonicalPath(path, files.useCaseSensitiveFileNames), program.getCompilerOptions())
  const libraries = new NativeLibraries(program.getTypeChecker(), output, files)
  const order: ts.SourceFile[] = []
  const dependencies = new Map<ts.SourceFile, readonly ts.SourceFile[]>()
  const dynamicImports = new Map<ts.CallExpression, ts.SourceFile>()
  const active: ts.SourceFile[] = []
  const completed = new Set<ts.SourceFile>()

  function visit(file: ts.SourceFile): void {
    active.push(file)
    const direct = new Set<ts.SourceFile>()
    for (const statement of file.statements) {
      if ((!ts.isImportDeclaration(statement) && !ts.isExportDeclaration(statement)) || !statement.moduleSpecifier) continue
      const target = moduleTarget(statement, program, resolutionCache, libraries, files)
      if (!target) continue
      direct.add(target)
      if (completed.has(target)) continue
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
    dependencies.set(file, [...direct])
    order.push(file)
  }

  visit(entry)
  const discoverImports = (node: ts.Node): void => {
    if (ts.isCallExpression(node) && node.expression.kind === ts.SyntaxKind.ImportKeyword) {
      const [specifier, attributes] = node.arguments
      if (attributes) return unsupported(attributes)
      if (!specifier || !ts.isStringLiteralLike(specifier)) return fail(specifier ?? node, 'Use a literal local module specifier in import().')
      if (!/^\.\.?\//.test(specifier.text) && !matchesAlias(program.getCompilerOptions().paths, specifier.text)) {
        return fail(specifier, 'Dynamic imports must reference a local TypeScript module.')
      }
      const target = localModule(specifier, program, resolutionCache, files)
      dynamicImports.set(node, target)
      if (!completed.has(target)) visit(target)
    }
    ts.forEachChild(node, discoverImports)
  }
  for (const module of order) discoverImports(module)
  const graph: ModuleGraph = { entry, modules: order, dependencies, dynamicImports }
  return { graph, includes: [...libraries.includes.values()], libraryFunctions: libraries.functions }
}
