import ts from 'typescript'
import { call, name } from '../ahk.js'
import type { Expression, RuntimeFunction, Statement } from '../ahk.js'
import { containsSuspension } from './suspension.js'
import { Bindings } from './bindings.js'
import { hasModifier } from './classes.js'
import { fail, sourcePosition } from './diagnostic.js'
import { bindingIdentifiers, varDeclarations } from './hoist.js'
import { originalJsonFile, type JsonValue } from './json-modules.js'
import { ModuleNamespaces } from './module-namespaces.js'
import type { ModuleGraph } from './modules.js'
import type { LiteralFunction } from './literal-functions.js'
import { Values } from './values.js'
import { NumericUpdates } from './numeric-updates.js'
import type { LoweringProject, Scope } from './lowering/context.js'
import { StatementLowering } from './lowering/statements.js'
import { ClassLowering } from './lowering/classes.js'
import { FunctionLowering } from './lowering/functions.js'
import { SuspensionLowering } from './lowering/suspension.js'
import { SuspendedLoopLowering } from './lowering/suspended-loops.js'
import { ExpressionLowering } from './lowering/expressions.js'
import { AssignmentLowering } from './lowering/assignments.js'
import { CallLowering } from './lowering/calls.js'
import { MemberLowering } from './lowering/members.js'
import { RecordLowering } from './lowering/records.js'

export class Lowering {
  readonly runtime = new Set<RuntimeFunction>()
  readonly bindings: Bindings
  readonly values: Values
  readonly numericUpdates: NumericUpdates
  readonly namespaces: ModuleNamespaces
  project: LoweringProject = {
    files: new Set(), indices: new Map(), dynamicImports: new Map(), projectWideImports: new Set(),
    aliases: { exact: [], wildcards: [] },
  }
  readonly statements: StatementLowering
  readonly classes: ClassLowering
  readonly functions: FunctionLowering
  readonly suspension: SuspensionLowering
  readonly suspendedLoops: SuspendedLoopLowering
  readonly expressions: ExpressionLowering
  readonly assignments: AssignmentLowering
  readonly calls: CallLowering
  readonly members: MemberLowering
  readonly records: RecordLowering
  readonly webViewPages: ts.StringLiteralLike[] = []

  constructor(
    checker: ts.TypeChecker, libraryFunctions: ReadonlyMap<ts.Symbol, string>,
    nativeDeclarations: string, caseSensitive: boolean, isStandardFile: (file: ts.SourceFile) => boolean,
    nativeNumbers = false,
    readonly literalFunctions: ReadonlyMap<ts.Node, LiteralFunction> = new Map(),
    lexicalBindings: ReadonlyMap<ts.Symbol, ts.Symbol> = new Map(),
  ) {
    this.bindings = new Bindings(checker, libraryFunctions, nativeDeclarations, caseSensitive, isStandardFile, lexicalBindings)
    this.values = new Values(checker, isStandardFile)
    this.numericUpdates = new NumericUpdates(checker, this.bindings)
    this.statements = new StatementLowering(this)
    this.classes = new ClassLowering(this)
    this.functions = new FunctionLowering(this, nativeNumbers)
    this.suspension = new SuspensionLowering(this)
    this.suspendedLoops = new SuspendedLoopLowering(this)
    this.expressions = new ExpressionLowering(this)
    this.assignments = new AssignmentLowering(this)
    this.calls = new CallLowering(this)
    this.members = new MemberLowering(this)
    this.records = new RecordLowering(this)
    this.namespaces = new ModuleNamespaces(this.bindings, this.runtime, (target) => {
      const source = target.valueDeclaration
      return source && ts.isSourceFile(source) && this.project.files.has(source)
        ? this.namespaces.value(target) : this.functions.callableReference(target, this.bindings.exportedValue(target))
    })
  }

  modules(graph: ModuleGraph, displayPath: (file: string) => string, script = false): Statement[] {
    const {
      entry, modules: files, dependencies, dynamicImports, projectImports, projectAliases, components, jsonModules, linkErrors,
    } = graph
    this.bindings.resolution = graph.resolution
    const indices = new Map(files.map((file, ordinal) => [file, ordinal + 1]))
    if (script) this.bindings.registerScript(entry, varDeclarations(entry))
    this.project = {
      files: new Set(files), indices, aliases: projectAliases, projectWideImports: projectImports,
      dynamicImports: new Map([...dynamicImports].map(([call, targets]) =>
        [call, targets.map((target) => ({ ...target, index: indices.get(target.file)! }))])),
    }
    for (const file of files) {
      this.bindings.analyzeBindings(file)
      this.numericUpdates.analyze(file)
    }
    const asynchronous = files.map((file) => containsSuspension(file, 'await'))
    if (!dynamicImports.size && !components.size && !asynchronous.some(Boolean) &&
        !files.some((file) => this.bindings.needsIterationScope(file))) {
      const statements = files.flatMap((file): Statement[] => {
        const json = jsonModules.get(file)
        const original = originalJsonFile(file)
        return json === undefined ? this.module(file) : [{
          kind: 'declaration', scope: 'global', name: this.bindings.jsonBinding(file),
          value: this.jsonValue(json, original), source: sourcePosition(original.statements[0] ?? original),
        }]
      })
      return [...this.namespaces.declarations, ...statements]
    }
    this.runtime.add('moduleEvaluation')
    const declarations: Statement[] = []
    const elements = files.map((file, ordinal) => {
      const linkError = linkErrors.get(file)
      const initializer = linkError ? this.failedModuleInitializer(linkError, declarations)
        : this.moduleInitializer(file, asynchronous[ordinal]!, declarations, jsonModules.get(file))
      const required = (dependencies.get(file) ?? []).map((source): Expression => ({
        kind: 'number', value: indices.get(source)!,
      }))
      return call(name('ts_runtime_Module'), [
        { kind: 'string', value: displayPath(file.fileName) }, name(initializer),
        { kind: 'boolean', value: asynchronous[ordinal]! }, { kind: 'array', elements: required },
        { kind: 'number', value: components.get(file) ?? 0 },
      ])
    })
    return [...this.namespaces.declarations, ...declarations,
      { kind: 'expression', expression: call(name('ts_runtime_evaluateModules'), [
        { kind: 'array', elements }, { kind: 'number', value: indices.get(entry)! },
      ]) }]
  }

  private failedModuleInitializer(message: string, declarations: Statement[]): string {
    this.runtime.add('errors')
    const initializer = this.bindings.allocate('module_link_error')
    declarations.push({
      kind: 'function', name: initializer, parameters: [], globals: [], body: [{
        kind: 'throw', value: call(name('ts_runtime_SyntaxError'), [{ kind: 'string', value: message }]),
      }],
    })
    return initializer
  }

  private module(source: ts.SourceFile): Statement[] {
    const scope: Scope = { kind: 'global', callbacks: [], globals: new Set() }
    const script = this.scriptDeclarations(source, scope)
    const hoisted = this.statements.hoistVars(source, scope)
    const body = this.statements.lowerList(source.statements, scope)
    return [...scope.callbacks, ...scope.functionCells ?? [], ...script, ...hoisted, ...body]
  }

  private scriptDeclarations(file: ts.SourceFile, scope: Scope): Statement[] {
    if (!this.bindings.isScriptFile(file)) return []
    scope.receiver = this.runtimeCall('globalObject', [])
    this.runtime.add('scriptGlobal')
    const functions = this.bindings.scriptFunctionDeclarations()
    const declared = new Set(functions.map(({ name }) => name!.text))
    const body: Statement[] = []
    for (const statement of file.statements) {
      if (!ts.isVariableStatement(statement) || !(statement.declarationList.flags & ts.NodeFlags.BlockScoped) ||
          hasModifier(statement, ts.SyntaxKind.DeclareKeyword)) continue
      for (const declaration of statement.declarationList.declarations) {
        for (const identifier of bindingIdentifiers(declaration.name)) {
          if (['undefined', 'NaN', 'Infinity'].includes(identifier.text)) {
            body.push({ kind: 'expression', expression: call(name('ts_runtime_checkGlobalLexical'), [
              { kind: 'string', value: identifier.text },
            ]) })
          }
        }
      }
    }
    for (const declaration of functions) {
      const identifier = declaration.name!
      body.push(...this.statements.functionDeclaration(declaration, scope), {
        kind: 'expression', expression: call(name('ts_runtime_scriptDeclare'), [
          { kind: 'string', value: identifier.text },
          this.functions.declarationReference(declaration, this.bindings.identifier(identifier)),
        ]),
      })
    }
    for (const variable of varDeclarations(file)) {
      if (declared.has(variable.text)) continue
      declared.add(variable.text)
      body.push({ kind: 'expression', expression: call(name('ts_runtime_scriptDeclare'), [
        { kind: 'string', value: variable.text },
      ]) })
    }
    return body
  }

  private moduleInitializer(file: ts.SourceFile, async: boolean, declarations: Statement[], json?: JsonValue): string {
    const bindings = new Set<string>()
    const hoisted = new Set(varDeclarations(file).filter(node => !this.bindings.isScriptBinding(node))
      .map((node) => this.bindings.identifier(node)))
    for (const binding of hoisted) bindings.add(binding)
    const collect = (node: ts.Statement): void => {
      if (hasModifier(node, ts.SyntaxKind.DeclareKeyword)) return
      if (ts.isModuleDeclaration(node) && node.body) {
        if (ts.isModuleBlock(node.body)) node.body.statements.forEach(collect)
        else if (ts.isModuleDeclaration(node.body)) collect(node.body)
      } else if (ts.isVariableStatement(node)) {
        for (const declaration of node.declarationList.declarations) {
          for (const binding of bindingIdentifiers(declaration.name)) {
            if (!this.bindings.isScriptBinding(binding)) bindings.add(this.bindings.identifier(binding))
          }
        }
      } else if (ts.isEnumDeclaration(node)) {
        if (!hasModifier(node, ts.SyntaxKind.ConstKeyword)) bindings.add(this.bindings.identifier(node.name))
      } else if (ts.isClassDeclaration(node) && !this.classes.nativeClass(node)) {
        bindings.add(this.classes.classBinding(node))
      } else if (ts.isExportAssignment(node)) bindings.add(this.bindings.defaultExport(node))
    }
    file.statements.forEach(collect)
    const jsonBinding = json === undefined ? undefined : this.bindings.jsonBinding(file)
    if (jsonBinding !== undefined) bindings.add(jsonBinding)
    for (const binding of bindings) {
      declarations.push({
        kind: 'declaration', scope: 'global', name: binding,
        ...(hoisted.has(binding) && { value: this.runtimeCall('undefined', []) }),
      })
    }
    const initializer = this.bindings.allocate('module_initialize')
    const asyncResult = async ? this.bindings.allocate('module_promise') : undefined
    const scope: Scope = {
      kind: 'local', callbacks: [], globals: new Set(), module: { bindings, declarations },
      ...(asyncResult && { asyncResult }),
    }
    const script = this.scriptDeclarations(file, scope)
    const body = jsonBinding !== undefined
      ? [this.statements.initializeBinding(jsonBinding, this.jsonValue(json!, originalJsonFile(file)), scope)]
      : async ? this.suspension.suspensionStatements(file.statements, scope) : this.suspension.syncStatements(file.statements, scope)
    declarations.push({
      kind: 'function', name: initializer, parameters: asyncResult ? [{ name: asyncResult }] : [],
      globals: [...scope.globals], body: this.suspension.continuationBody(scope, [...script, ...body]),
    })
    return initializer
  }

  private jsonValue(value: JsonValue, file: ts.SourceFile): Expression {
    const checkString = (text: string): string => {
      if (/[\u0000\p{Surrogate}]/u.test(text)) {
        return fail(file.statements[0] ?? file, 'This JSON string cannot be represented in AHK source.')
      }
      return text
    }
    if (value === null) return this.runtimeCall('null', [])
    if (typeof value === 'string') return { kind: 'string', value }
    if (typeof value === 'boolean') return { kind: 'boolean', value }
    if (typeof value === 'number') {
      if (Object.is(value, -0)) return this.expressions.numberConstant('negativeZero')
      if (!Number.isFinite(value)) return this.expressions.numberConstant(value > 0 ? 'positiveInfinity' : 'negativeInfinity')
      return { kind: 'number', value }
    }
    if (Array.isArray(value)) return { kind: 'array', elements: value.map((item) => this.jsonValue(item, file)) }
    this.runtime.add('recordMap')
    return { kind: 'record', fields: Object.entries(value).map(([key, data]) => ({
      key: checkString(key), value: this.jsonValue(data, file),
    })) }
  }

  runtimeCall(helper: RuntimeFunction, args: readonly Expression[]): Expression {
    this.runtime.add(helper)
    return call(name(`ts_runtime_${helper}`), args)
  }

  webViewPage(node: ts.CallExpression): Expression {
    const page = node.arguments[0]
    if (!page || !ts.isStringLiteralLike(page) || !/^\.\.?\/.+\.html$/i.test(page.text)) {
      return fail(page ?? node, 'Use a literal relative .html path for openWebView.')
    }
    return { kind: 'number', value: this.webViewPages.push(page) }
  }
}
