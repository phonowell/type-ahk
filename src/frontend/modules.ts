import { extname } from 'node:path'
import ts from 'typescript'
import { fail, unsupported } from './diagnostic.js'
import { canonicalPath } from './files.js'
import type { SourceFiles } from './files.js'
import { javaScriptGrammar } from './javascript-grammar.js'
import { JavaScriptImports } from './javascript-imports.js'
import { checkImportAttributes, readJsonModule, type JsonValue } from './json-modules.js'
import { NativeLibraries } from './libraries.js'
import { projectSpecifiers, wildcardFiles } from './module-specifiers.js'
import { moduleLinkFailures, type ExportResolution } from './module-links.js'
import { nativeModule } from './program.js'

export interface ModuleGraph {
  entry: ts.SourceFile
  modules: readonly ts.SourceFile[]
  dependencies: ReadonlyMap<ts.SourceFile, readonly ts.SourceFile[]>
  dynamicImports: ReadonlyMap<ts.CallExpression, readonly DynamicTarget[]>
  projectImports: ReadonlySet<ts.CallExpression>
  projectAliases: ProjectAliases
  components: ReadonlyMap<ts.SourceFile, number>
  jsonModules: ReadonlyMap<ts.SourceFile, JsonValue>
  resolution: ExportResolution
  linkErrors: ReadonlyMap<ts.SourceFile, string>
}

interface DynamicTarget {
  specifier: string
  file: ts.SourceFile
}

interface ProjectAliases {
  exact: readonly string[]
  wildcards: readonly { prefix: string; suffix: string; file?: ts.SourceFile }[]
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
  javaScript?: JavaScriptImports,
) {
  const { moduleSpecifier } = statement
  if (!moduleSpecifier) return
  if (!ts.isStringLiteral(moduleSpecifier)) return unsupported(moduleSpecifier)
  const specifier = moduleSpecifier.text
  const relativeImport = /^\.\.?\//.test(specifier)
  if (specifier === nativeModule || isTypeOnly(statement)) {
    checkImportAttributes(moduleSpecifier, statement.attributes, false)
    return
  }
  if (specifier.endsWith('.ahk')) {
    checkImportAttributes(moduleSpecifier, statement.attributes, false)
    if (!relativeImport) return fail(moduleSpecifier, 'Import handwritten AutoHotkey libraries by relative path.')
    if (ts.isExportDeclaration(statement)) return fail(moduleSpecifier, 'Import native functions by name before re-exporting them.')
    libraries.add(moduleSpecifier, statement.importClause)
    return
  }
  const sourcePath = sourceModulePath(specifier, moduleSpecifier.getSourceFile(), program, resolveModule, files)
  if (!sourcePath) {
    const runtimeOptions: ts.CompilerOptions = { ...program.getCompilerOptions(), noDtsResolution: true }
    const path = ts.resolveModuleName(specifier, statement.getSourceFile().fileName, runtimeOptions, files)
      .resolvedModule?.resolvedFileName
    if (path && ['.js', '.mjs', '.cjs'].includes(extname(path))) {
      if (!javaScript) return fail(moduleSpecifier, 'JavaScript imports require the disk compiler. Use the CLI to build this project.')
      checkImportAttributes(moduleSpecifier, statement.attributes, false)
      javaScript.add(statement, moduleSpecifier, files.realpath?.(path) ?? path)
      return
    }
  }
  const target = sourceFile(moduleSpecifier, sourcePath, program)
  const json = target.fileName.endsWith('.json')
  checkImportAttributes(moduleSpecifier, statement.attributes, json)
  return target
}

function sourceFile(specifier: ts.StringLiteralLike, path: string | undefined, program: ts.Program): ts.SourceFile {
  const source = path && program.getSourceFile(path)
  return source || fail(specifier, 'Runtime imports require a supported .ts or .json implementation. For packages, check package.json exports.')
}

function sourceModulePath(
  specifier: string, from: ts.SourceFile, program: ts.Program, cache: ts.ModuleResolutionCache, files: SourceFiles,
): string | undefined {
  const resolved = ts.resolveModuleName(specifier, from.fileName,
    program.getCompilerOptions(), files, cache).resolvedModule
  const path = resolved?.resolvedFileName
  if (!path || path.endsWith('.d.ts') ||
      !['.ts', '.json'].includes(extname(path))) return undefined
  return path
}

export function loadModules(
  entry: ts.SourceFile, program: ts.Program, output: string, files: SourceFiles,
  moduleFiles: () => readonly string[], canBundleJavaScript: boolean, javaScriptGoal: boolean,
) {
  const resolutionCache = ts.createModuleResolutionCache(files.getCurrentDirectory(),
    (path) => canonicalPath(path, files.useCaseSensitiveFileNames), program.getCompilerOptions())
  const checker = program.getTypeChecker()
  const libraries = new NativeLibraries(checker, output, files)
  const javaScript = canBundleJavaScript ? new JavaScriptImports(checker) : undefined
  const order: ts.SourceFile[] = []
  const dependencies = new Map<ts.SourceFile, readonly ts.SourceFile[]>()
  const staticRequests = new Map<ts.SourceFile, Map<ts.ImportDeclaration | ts.ExportDeclaration, ts.SourceFile>>()
  const dynamicImports = new Map<ts.CallExpression, readonly DynamicTarget[]>()
  const projectImports = new Set<ts.CallExpression>()
  const jsonModules = new Map<ts.SourceFile, JsonValue>()
  const additionalRoots = new Set<string>()
  const visited = new Set<ts.SourceFile>()

  function visit(file: ts.SourceFile): void {
    if (visited.has(file)) return
    visited.add(file)
    if (file.fileName.endsWith('.json')) jsonModules.set(file, readJsonModule(file))
    const direct = new Set<ts.SourceFile>()
    const requests = new Map<ts.ImportDeclaration | ts.ExportDeclaration, ts.SourceFile>()
    staticRequests.set(file, requests)
    for (const statement of file.statements) {
      if ((!ts.isImportDeclaration(statement) && !ts.isExportDeclaration(statement)) || !statement.moduleSpecifier) continue
      const target = moduleTarget(statement, program, resolutionCache, libraries, files, javaScript)
      if (!target) continue
      requests.set(statement, target)
      direct.add(target)
      visit(target)
    }
    dependencies.set(file, [...direct])
    order.push(file)
  }

  visit(entry)
  const discoverImports = (node: ts.Node): void => {
    if (ts.isCallExpression(node) && ts.isIdentifier(node.expression) && node.expression.text === 'eval' &&
        node.arguments.length === 1 && ts.isStringLiteralLike(node.arguments[0]!) && node.arguments[0].text.includes('import') &&
        checker.getSymbolAtLocation(node.expression)?.declarations?.some(d => program.isSourceFileDefaultLibrary(d.getSourceFile()))) {
      const source = ts.createSourceFile(node.getSourceFile().fileName, node.arguments[0].text, ts.ScriptTarget.Latest, true, ts.ScriptKind.JS)
      const targets: DynamicTarget[] = []
      const collect = (child: ts.Node): void => {
        if (ts.isCallExpression(child) && child.expression.kind === ts.SyntaxKind.ImportKeyword &&
            child.arguments[0] && ts.isStringLiteralLike(child.arguments[0])) {
          discoverImports(child)
          targets.push(...dynamicImports.get(child) ?? [])
          dynamicImports.delete(child)
          return
        }
        ts.forEachChild(child, collect)
      }
      collect(source)
      if (targets.length) dynamicImports.set(node, targets)
    }
    if (ts.isCallExpression(node) && node.expression.kind === ts.SyntaxKind.ImportKeyword) {
      const [specifier] = node.arguments
      if (!specifier) return unsupported(node)
      const targets: DynamicTarget[] = []
      if (ts.isStringLiteralLike(specifier)) {
        const path = sourceModulePath(specifier.text, node.getSourceFile(), program, resolutionCache, files)
        const target = path && program.getSourceFile(path)
        if (target) {
          targets.push({ specifier: specifier.text, file: target })
          visit(target)
        } else if (path) {
          additionalRoots.add(path)
        }
      } else {
        const type = checker.getTypeAtLocation(specifier)
        const candidates = type.isUnion() ? type.types : [type]
        if (!candidates.every((candidate) => candidate.isStringLiteral())) {
          if (projectImports.size === 0) {
            for (const path of [...moduleFiles()].sort()) {
              if (path.endsWith('.d.ts') || !['.ts', '.json'].includes(extname(path))) continue
              const source = program.getSourceFile(path)
              if (source) visit(source)
              else if (files.fileExists(path)) additionalRoots.add(path)
            }
          }
          projectImports.add(node)
          return ts.forEachChild(node, discoverImports)
        }
        for (const text of candidates.map((candidate) => candidate.value).sort()) {
          const path = sourceModulePath(text, node.getSourceFile(), program, resolutionCache, files)
          if (!path) continue
          const target = program.getSourceFile(path)
          if (target) {
            targets.push({ specifier: text, file: target })
            visit(target)
          } else {
            additionalRoots.add(path)
          }
        }
      }
      dynamicImports.set(node, targets)
    }
    ts.forEachChild(node, discoverImports)
  }
  for (const module of order) discoverImports(module)
  if (additionalRoots.size) return { additionalRoots: [...additionalRoots].sort() }
  let projectAliases: ProjectAliases = { exact: [], wildcards: [] }
  if (projectImports.size) {
    const known = new Map(order.map((file) => [canonicalPath(file.fileName, files.useCaseSensitiveFileNames), file]))
    const bundled = order.map((file) => file.fileName)
    const options = program.getCompilerOptions()
    const paths = options.paths ?? {}
    const aliases = Object.entries(paths)
    const exact = new Set(aliases.filter(([alias]) => !alias.includes('*')).map(([alias]) => alias))
    const precedingPaths: Record<string, string[]> = Object.create(null)
    const wildcards = aliases.flatMap(([alias, replacements]) => {
      const star = alias.indexOf('*')
      if (star < 0) return []
      let file: ts.SourceFile | undefined
      const earlier = []
      for (const replacement of replacements) {
        if (replacement.includes('*')) {
          earlier.push(replacement)
          continue
        }
        const resolved = ts.resolveModuleName(replacement, entry.fileName, options, files, resolutionCache).resolvedModule
        if (!resolved) continue
        file = known.get(canonicalPath(resolved.resolvedFileName, files.useCaseSensitiveFileNames))
        if (file && earlier.length) precedingPaths[alias] = earlier
        break
      }
      return [{ prefix: alias.slice(0, star), suffix: alias.slice(star + 1), ...(file && { file }) }]
    }).sort((left, right) => right.prefix.length - left.prefix.length)
    if (Object.keys(precedingPaths).length) {
      const excluded = wildcardFiles(Object.values(precedingPaths).flat(), files)
        .filter((path) => !known.has(canonicalPath(path, files.useCaseSensitiveFileNames)))
      for (const specifier of projectSpecifiers(entry.fileName, excluded, precedingPaths)) {
        if (!/^\.\.?\//.test(specifier)) exact.add(specifier)
      }
    }
    projectAliases = {
      exact: [...exact].sort(), wildcards,
    }
    const lookup = new Map<ts.SourceFile, DynamicTarget[]>()
    for (const node of projectImports) {
      const importer = node.getSourceFile()
      let targets = lookup.get(importer)
      if (!targets) {
        targets = []
        const candidates = new Set([...projectSpecifiers(importer.fileName, bundled, paths), ...projectAliases.exact])
        for (const specifier of [...candidates].sort()) {
          if (specifier === nativeModule) continue
          const path = sourceModulePath(specifier, importer, program, resolutionCache, files)
          const file = path && known.get(canonicalPath(path, files.useCaseSensitiveFileNames))
          if (file) targets.push({ specifier, file })
        }
        lookup.set(importer, targets)
      }
      dynamicImports.set(node, targets)
    }
  }
  const resolution: ExportResolution = { ambiguous: new Map(), imports: new Map() }
  const failures = new Map(moduleLinkFailures(staticRequests, checker, resolution))
  if (javaScriptGoal) {
    // Imported JavaScript always has the module parse goal, even from a script.
    for (const file of order) {
      if (file === entry || jsonModules.has(file)) continue
      const grammar = javaScriptGrammar(file.fileName, file.text, 'module')
      if (typeof grammar !== 'string') failures.set(file, { node: file, message: grammar.message })
    }
    // A failed static dependency prevents the importing module from running.
    // Dynamic edges are deliberately absent: import() rejects when evaluated.
    const checked = new Set<ts.SourceFile>()
    function checkStatic(file: ts.SourceFile): void {
      if (checked.has(file)) return
      checked.add(file)
      for (const [request, target] of staticRequests.get(file) ?? []) {
        checkStatic(target)
        const error = failures.get(target)
        if (error) fail(request.moduleSpecifier ?? request, error.message, 'AHK1011')
      }
    }
    checkStatic(entry)
  }
  const entryFailure = failures.get(entry)
  if (entryFailure) fail(entryFailure.node, entryFailure.message, 'AHK1011')
  const linkErrors = new Map([...failures].map(([file, failure]) => [file, failure.message]))
  for (const file of linkErrors.keys()) dependencies.set(file, [])
  const components = cyclicComponents(order, dependencies)
  const graph: ModuleGraph = { resolution, entry, modules: order, dependencies, dynamicImports, projectImports, projectAliases, components, jsonModules, linkErrors }
  return {
    graph, opaqueRuntime: libraries.opaqueRuntime, includes: [...libraries.includes.values()], libraryFunctions: new Map([...libraries.functions, ...javaScript?.functions ?? []]),
    javaScript: javaScript?.entries ?? [],
  }
}

function cyclicComponents(
  finishOrder: readonly ts.SourceFile[], dependencies: ReadonlyMap<ts.SourceFile, readonly ts.SourceFile[]>,
): Map<ts.SourceFile, number> {
  const reverse = new Map(finishOrder.map((file): [ts.SourceFile, ts.SourceFile[]] => [file, []]))
  for (const [file, required] of dependencies) {
    for (const dependency of required) reverse.get(dependency)!.push(file)
  }
  const assigned = new Set<ts.SourceFile>()
  const result = new Map<ts.SourceFile, number>()
  let component = 0
  for (const file of [...finishOrder].reverse()) {
    if (assigned.has(file)) continue
    const members: ts.SourceFile[] = []
    const pending = [file]
    assigned.add(file)
    while (pending.length) {
      const member = pending.pop()!
      members.push(member)
      for (const importer of reverse.get(member)!) {
        if (assigned.has(importer)) continue
        assigned.add(importer)
        pending.push(importer)
      }
    }
    if (members.length === 1 && !dependencies.get(file)?.includes(file)) continue
    component += 1
    for (const member of members) result.set(member, component)
  }
  return result
}
