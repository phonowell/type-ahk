import ts from 'typescript'
import { call, name } from '../ahk.js'
import type { Expression, FunctionDeclaration, MemberValue, RuntimeFunction, Statement } from '../ahk.js'
import type { Bindings } from './bindings.js'
import type { ModuleGraph } from './modules.js'

export interface IndexedModuleTarget {
  specifier: string
  file: ts.SourceFile
  index: number
}

export class ModuleNamespaces {
  private readonly functions: FunctionDeclaration[] = []
  private readonly namespaceAccessors = new Map<ts.Symbol | ts.SourceFile, string>()
  private readonly projectLookups = new Map<ts.SourceFile, string>()

  constructor(
    private readonly bindings: Bindings,
    private readonly runtime: Set<RuntimeFunction>,
    private readonly readExport: (target: ts.Symbol) => Expression,
  ) {}

  get declarations(): readonly FunctionDeclaration[] {
    return this.functions
  }

  value(symbol: ts.Symbol): Expression {
    return call(name(this.accessor(symbol)), [])
  }

  projectLookup(
    importer: ts.SourceFile, targets: readonly IndexedModuleTarget[],
    aliases: ModuleGraph['projectAliases'], indices: ReadonlyMap<ts.SourceFile, number>,
  ): string {
    const known = this.projectLookups.get(importer)
    if (known) return known
    const accessor = this.bindings.allocate('project_imports')
    const table = this.bindings.allocate('import_targets')
    const tableName = name(table)
    const rules: MemberValue = { kind: 'member', object: tableName, property: 'AliasPatterns' }
    const entries: Statement[] = [{ kind: 'assignment', name: table, value: call(name('Map'), []) }]
    const falseValue: Expression = { kind: 'boolean', value: false }
    const setTarget = (key: Expression, value: Expression) => {
      entries.push({
        kind: 'indexed-assignment', target: { kind: 'indexed', object: tableName, index: key }, value,
      })
    }
    const string = (value: string): Expression => ({ kind: 'string', value })
    const targetValue = (specifier: Expression, file: ts.SourceFile, index: number): Expression => {
      const module = this.bindings.moduleSymbol(file)
      return { kind: 'array', elements: [
        specifier, { kind: 'number', value: index }, name(this.accessor(module, file)),
        { kind: 'boolean', value: file.fileName.endsWith('.json') },
      ] }
    }
    const found = new Set(targets.map(({ specifier }) => specifier))
    for (const alias of aliases.exact) {
      if (!found.has(alias)) setTarget(string(alias), falseValue)
    }
    for (const { specifier, file, index } of targets) {
      const key = string(specifier)
      setTarget(key, targetValue(key, file, index))
    }
    entries.push({ kind: 'member-assignment', target: rules, value: { kind: 'array', elements: [] } })
    for (const { prefix, suffix, file } of aliases.wildcards) {
      const value = file ? targetValue(string(prefix + '*' + suffix), file, indices.get(file)!) : falseValue
      entries.push({ kind: 'expression', expression: call({ kind: 'member', object: rules, property: 'Push' }, [{
        kind: 'array', elements: [string(prefix), string(suffix), value],
      }]) })
    }
    this.functions.push({
      kind: 'function', name: accessor, parameters: [], globals: [], body: [
        { kind: 'declaration', scope: 'static', name: table },
        { kind: 'if', test: { kind: 'unary', operator: '!', operand: call(name('IsSet'), [name(table)]) }, then: entries },
        { kind: 'return', value: name(table) },
      ],
    })
    this.projectLookups.set(importer, accessor)
    return accessor
  }

  accessor(symbol: ts.Symbol): string
  accessor(symbol: ts.Symbol | undefined, file: ts.SourceFile): string
  accessor(symbol: ts.Symbol | undefined, file?: ts.SourceFile): string {
    // Script files have no module symbol and expose no global bindings as exports.
    const key = symbol ?? file!
    const existing = this.namespaceAccessors.get(key)
    if (existing) return existing
    this.runtime.add('recordMap')
    this.runtime.add('moduleNamespace')
    const accessor = this.bindings.allocate('module_namespace')
    this.namespaceAccessors.set(key, accessor)
    const arguments_: Expression[] = [{ kind: 'string', value: accessor }]
    for (const [key, target] of symbol ? this.bindings.namespaceExports(symbol) : []) {
      const getter = this.bindings.allocate('module_export')
      const binding = this.readExport(target)
      let value = binding
      if (binding.kind === 'name' && !(target.valueDeclaration && ts.isFunctionDeclaration(target.valueDeclaration))) {
        this.runtime.add('unboundName')
        value = {
          kind: 'conditional', test: call(name('IsSet'), [binding]), yes: binding,
          no: call(name('ts_runtime_unboundName'), [{ kind: 'string', value: key }]),
        }
      }
      this.functions.push({
        kind: 'function', name: getter, parameters: [], globals: [], body: [{ kind: 'return', value }],
      })
      arguments_.push({ kind: 'string', value: key }, name(getter))
    }
    this.functions.push({
      kind: 'function', name: accessor, parameters: [], globals: [],
      body: [{ kind: 'return', value: call(name('ts_runtime_getModuleNamespace'), arguments_) }],
    })
    return accessor
  }
}
