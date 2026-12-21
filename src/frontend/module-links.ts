import ts from 'typescript'

type Request = ts.ImportDeclaration | ts.ExportDeclaration
type LinkFailure = { node: ts.Node; message: string }
type Binding = { file: ts.SourceFile; name: string }
type Resolved = Binding | 'ambiguous' | undefined

export interface ExportResolution {
  ambiguous: Map<ts.SourceFile, Set<string>>
  imports: Map<ts.Symbol, ts.Symbol>
}

export function moduleLinkFailures(
  requests: ReadonlyMap<ts.SourceFile, ReadonlyMap<Request, ts.SourceFile>>,
  checker: ts.TypeChecker, resolution: ExportResolution,
): ReadonlyMap<ts.SourceFile, LinkFailure> {
  const local = new Map<ts.SourceFile, Map<string, Binding>>()
  const indirect = new Map<ts.SourceFile, Map<string, Binding>>()
  const stars = new Map<ts.SourceFile, ts.SourceFile[]>()

  for (const [file, edges] of requests) {
    const module = checker.getSymbolAtLocation(file)
    const bindings = new Map<string, Binding>()
    if (module?.exports) {
      for (const symbol of module.exports.values()) {
        if (symbol.declarations?.some(node => ts.isExportSpecifier(node) && node.parent.parent.moduleSpecifier)) continue
        const target = symbol.flags & ts.SymbolFlags.Alias ? checker.getAliasedSymbol(symbol) : symbol
        const declaration = target.valueDeclaration ?? target.declarations?.[0]
        if (declaration) bindings.set(symbol.name, {
          file: declaration.getSourceFile(), name: ts.isSourceFile(declaration) ? '*' : target.name,
        })
      }
    }
    local.set(file, bindings)
    const named = new Map<string, Binding>()
    const starTargets: ts.SourceFile[] = []
    for (const [edge, target] of edges) {
      if (!ts.isExportDeclaration(edge)) continue
      if (!edge.exportClause) starTargets.push(target)
      else if (ts.isNamespaceExport(edge.exportClause)) {
        bindings.set(edge.exportClause.name.text, { file: target, name: '*' })
      } else {
        for (const value of edge.exportClause.elements) {
          if (!value.isTypeOnly) named.set(value.name.text, { file: target, name: (value.propertyName ?? value.name).text })
        }
      }
    }
    indirect.set(file, named)
    stars.set(file, starTargets)
  }

  function resolve(file: ts.SourceFile, name: string, visited: Map<ts.SourceFile, Set<string>>): Resolved {
    let names = visited.get(file)
    if (!names) visited.set(file, names = new Set())
    if (names.has(name)) return
    names.add(name)
    const binding = local.get(file)?.get(name)
    if (binding) return binding
    const alias = indirect.get(file)?.get(name)
    if (alias) return resolve(alias.file, alias.name, visited)
    if (name === 'default') return
    let found: Binding | undefined
    for (const target of stars.get(file) ?? []) {
      const candidate = resolve(target, name, visited)
      if (candidate === 'ambiguous') return candidate
      if (!candidate) continue
      if (found && (candidate.file !== found.file || candidate.name !== found.name)) return 'ambiguous'
      found = candidate
    }
    return found
  }

  function check(target: ts.SourceFile, node: ts.Node, name: string): LinkFailure | undefined {
    const result = resolve(target, name, new Map())
    if (!result) return { node, message: `Module has no export named ${JSON.stringify(name)}.` }
    if (result === 'ambiguous') return { node, message: `Module export ${JSON.stringify(name)} is ambiguous.` }
  }

  // The TS checker chooses one star export on ambiguity and can report an
  // unknown alias when a cycle precedes the unique concrete declaration.
  for (const [file, targets] of stars) {
    if (targets.length < 2) continue
    const module = checker.getSymbolAtLocation(file)
    if (!module) continue
    for (const symbol of checker.getExportsOfModule(module)) {
      if (resolve(file, symbol.name, new Map()) !== 'ambiguous') continue
      const names = resolution.ambiguous.get(file) ?? new Set<string>()
      names.add(symbol.name)
      resolution.ambiguous.set(file, names)
    }
  }

  const failures = new Map<ts.SourceFile, LinkFailure>()
  for (const [file, edges] of requests) {
    for (const [request, target] of edges) {
      let failure: LinkFailure | undefined
      if (ts.isImportDeclaration(request)) {
        const clause = request.importClause
        if (clause?.name) failure = check(target, clause.name, 'default')
        if (!failure && clause?.namedBindings && ts.isNamedImports(clause.namedBindings)) {
          for (const value of clause.namedBindings.elements) {
            if (!value.isTypeOnly) failure = check(target, value, (value.propertyName ?? value.name).text)
            if (failure) break
            const alias = checker.getSymbolAtLocation(value.name)
            if (!alias || !(alias.flags & ts.SymbolFlags.Alias) || checker.getAliasedSymbol(alias).valueDeclaration) continue
            const binding = resolve(target, (value.propertyName ?? value.name).text, new Map())
            if (!binding || binding === 'ambiguous') continue
            const module = checker.getSymbolAtLocation(binding.file)
            const leaf = module && checker.getExportsOfModule(module).find(item => item.name === binding.name)
            if (leaf?.valueDeclaration) resolution.imports.set(alias, leaf)
          }
        }
      } else if (request.exportClause && ts.isNamedExports(request.exportClause)) {
        for (const value of request.exportClause.elements) {
          if (!value.isTypeOnly) failure = check(target, value, (value.propertyName ?? value.name).text)
          if (failure) break
        }
      }
      if (failure) {
        failures.set(file, failure)
        break
      }
    }
  }

  for (const file of requests.keys()) {
    if (failures.has(file)) continue
    const seen = new Set([file])
    for (const current of seen) {
      const failure = failures.get(current)
      if (failure) {
        failures.set(file, failure)
        break
      }
      for (const dependency of requests.get(current)?.values() ?? []) seen.add(dependency)
    }
  }
  return failures
}
