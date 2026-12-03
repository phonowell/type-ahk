import ts from 'typescript'
import { call, name } from '../ahk.js'
import type { ClassDeclaration, Expression, FunctionDeclaration, IndexedValue, MemberValue, RuntimeFunction, Statement } from '../ahk.js'
import { containsSuspension, suspendedLoop } from './suspension.js'
import type { EnumerationLoop, SuspensionExpression, SuspensionKind, SuspensionLoop } from './suspension.js'
import { evaluateSuspended } from './suspended-expression.js'
import type { SuspensionSite } from './suspended-expression.js'
import { Bindings, integerParameter } from './bindings.js'
import { classHeritage, classKey, decoratorsOf, hasModifier, rejectDecorators } from './classes.js'
import type { FunctionNode } from './classes.js'
import { jumpDestination, labeledIteration } from './control.js'
import { fail, sourcePosition, unsupported } from './diagnostic.js'
import { bindingIdentifiers, varDeclarations } from './hoist.js'
import { originalJsonFile, type JsonValue } from './json-modules.js'
import type { ModuleGraph } from './modules.js'
import {
  arithmeticOperators, compoundOperators, logicalAssignment, relationalOperators,
  type ArithmeticOperator, type Operator,
} from './operators.js'
import { assignmentPattern, bindingPattern, unpack, type Pattern, type PatternTarget } from './patterns.js'
import { prepareRegExp } from './regexp.js'
import { Values } from './values.js'

interface ElementDecorators {
  callbacks: Expression
  displayName: Expression
  extras: Expression
  initializers?: Expression
}

interface Scope {
  kind: 'global' | 'local'
  callbacks: FunctionDeclaration[]
  globals: Set<string>
  closureAnchor?: string
  receiver?: Expression
  superHome?: Expression
  newTarget?: Expression
  afterSuper?: () => Statement[]
  runSuper?: (args: readonly Expression[]) => Expression
  asyncResult?: string
  suspensionJumps?: ReadonlyMap<ts.Statement, { next?: SuspensionJump; after: SuspensionJump }>
  exceptionHandler?: string
  cleanup?: SuspensionCleanup
  generator?: string
  syncContinuation?: boolean
  suspensionSites?: Map<Expression, SuspensionSite>
  sharedBindings?: ReadonlySet<string>
  module?: ModuleScope
}

interface ModuleScope {
  bindings: ReadonlySet<string>
  declarations: Statement[]
}

interface SuspensionJump {
  callback: string
  cleanup?: SuspensionCleanup
}

interface SuspensionCleanup {
  callback: string
  parent?: SuspensionCleanup
}

interface FunctionOptions {
  anchor?: string
  receiver?: Expression
  initialize?: (scope: Scope) => Statement[]
  afterSuper?: boolean
  receiverParameter?: string
  superHome?: Expression
  newTarget?: Expression
  captureNewTarget?: boolean
  expressionSuper?: boolean
}

const arrayCallbacks = {
  forEach: 'arrayEach',
  map: 'arrayMap',
  filter: 'arrayFilter',
} as const

const dateFields = new Map([
  ['getUTCFullYear', 1], ['getUTCMonth', 2], ['getUTCDate', 3],
  ['getUTCHours', 4], ['getUTCMinutes', 5], ['getUTCSeconds', 6],
  ['getUTCMilliseconds', 7], ['getUTCDay', 8],
])

const stringMethods = new Set([
  'toString', 'valueOf', 'trim', 'at', 'charAt', 'charCodeAt', 'codePointAt',
  'slice', 'substring', 'indexOf', 'includes', 'startsWith', 'endsWith', 'hasOwnProperty',
])

const mathMethods = new Set(['abs', 'floor', 'ceil', 'trunc', 'round', 'sqrt', 'sin', 'cos', 'tan', 'random'])
const numberConstants = new Map([
  ['MAX_VALUE', Number.MAX_VALUE], ['MIN_VALUE', Number.MIN_VALUE], ['EPSILON', Number.EPSILON],
  ['MAX_SAFE_INTEGER', Number.MAX_SAFE_INTEGER], ['MIN_SAFE_INTEGER', Number.MIN_SAFE_INTEGER],
])

function usesDynamicDispatch(kind: ReturnType<Values['kind']>): boolean {
  return kind === 'opaque' || kind === 'union'
}

function usesDynamicProperties(kind: ReturnType<Values['kind']>): boolean {
  return usesDynamicDispatch(kind) || kind === 'callable'
}

function isBlockFunction(node: ts.Statement): node is ts.FunctionDeclaration {
  return ts.isFunctionDeclaration(node) && !ts.isSourceFile(node.parent) && !ts.isModuleBlock(node.parent) &&
    !(ts.isBlock(node.parent) && ts.isFunctionLike(node.parent.parent))
}

function findInConstructorScope(
  node: ts.ConstructorDeclaration | ts.FunctionExpression, test: (child: ts.Node) => boolean,
): ts.Node | undefined {
  const visit = (child: ts.Node): ts.Node | undefined => {
    if (test(child)) return child
    if (ts.isTypeNode(child) || ts.isClassLike(child)) return
    if (ts.isFunctionLike(child) && !ts.isArrowFunction(child)) {
      return child.name && ts.isComputedPropertyName(child.name) ? visit(child.name.expression) : undefined
    }
    return ts.forEachChild(child, visit)
  }
  return ts.forEachChild(node, visit)
}

function usesNewTarget(node: ts.ConstructorDeclaration): boolean {
  return !!findInConstructorScope(node, (child) => ts.isMetaProperty(child) && child.keywordToken === ts.SyntaxKind.NewKeyword)
}

function hasSuperExpression(node: ts.ConstructorDeclaration): boolean {
  return !!findInConstructorScope(node, (child) => ts.isCallExpression(child) &&
    child.expression.kind === ts.SyntaxKind.SuperKeyword && !ts.isExpressionStatement(child.parent))
}

function needsReceiver(node: ts.FunctionDeclaration | ts.FunctionExpression): boolean {
  const first = node.parameters[0]?.name
  if (first && ts.isIdentifier(first) && first.text === 'this') return true
  const visitsThis = (child: ts.Node): true | undefined => {
    if (child.kind === ts.SyntaxKind.ThisKeyword) return true
    if (ts.isClassLike(child)) {
      const parent = classHeritage(child)
      return decoratorsOf(child).some(visitsThis) || (parent && visitsThis(parent)) ||
        child.members.some((member) => decoratorsOf(member).some(visitsThis) ||
          member.name && ts.isComputedPropertyName(member.name) && visitsThis(member.name)) ? true : undefined
    }
    if (ts.isTypeNode(child) || ts.isFunctionLike(child) && !ts.isArrowFunction(child)) return
    return ts.forEachChild(child, visitsThis)
  }
  return !!node.body && !!visitsThis(node.body)
}

const errorConstructors: Readonly<Record<string, string>> = {
  Error: 'Error', TypeError: 'TypeError', ReferenceError: 'UnsetError', RangeError: 'ts_runtime_RangeError',
  SyntaxError: 'ts_runtime_SyntaxError', EvalError: 'ts_runtime_EvalError', URIError: 'ts_runtime_URIError',
}

const intlConstructors = {
  Locale: 'intlLocale', Segmenter: 'intlSegmenter', ListFormat: 'intlListFormat', NumberFormat: 'intlNumberFormat',
  DateTimeFormat: 'intlDateFormat',
  Collator: 'intlCollator', PluralRules: 'intlPluralRules', RelativeTimeFormat: 'intlRelativeTime',
} as const

const intlMethods: ReadonlyMap<ReturnType<Values['kind']>, ReadonlyMap<string, string>> = new Map([
  ['intl-locale', new Map([['toString', 'ToString']])],
  ['intl-segmenter', new Map([['segment', 'Segment'], ['resolvedOptions', 'ResolvedOptions']])],
  ['intl-list-format', new Map([['format', 'Format'], ['formatToParts', 'FormatToParts'], ['resolvedOptions', 'ResolvedOptions']])],
  ['intl-number-format', new Map([['format', 'Format'], ['resolvedOptions', 'ResolvedOptions']])],
  ['intl-date-format', new Map([['format', 'Format'], ['formatToParts', 'FormatToParts'],
    ['formatRange', 'FormatRange'], ['formatRangeToParts', 'FormatRangeToParts'], ['resolvedOptions', 'ResolvedOptions']])],
  ['intl-collator', new Map([['compare', 'Compare'], ['resolvedOptions', 'ResolvedOptions']])],
  ['intl-plural-rules', new Map([['select', 'Select']])],
  ['intl-relative-time', new Map([['format', 'Format']])],
])

export class Lowering {
  readonly runtime = new Set<RuntimeFunction>()
  private readonly bindings: Bindings
  private readonly values: Values
  private readonly emittedEnums = new Set<string>()
  private readonly namespaceFunctions: FunctionDeclaration[] = []
  private readonly namespaceAccessors = new Map<ts.Symbol, string>()
  private readonly projectLookups = new Map<ts.SourceFile, string>()
  private readonly privateOwners = new Map<ts.ClassLikeDeclaration, string>()
  private moduleFiles = new Set<ts.SourceFile>()
  private dynamicImports = new Map<ts.CallExpression, readonly { specifier: string; file: ts.SourceFile; index: number }[]>()
  private projectImports: ReadonlySet<ts.CallExpression> = new Set()
  private projectAliases!: ModuleGraph['projectAliases']
  private moduleIndices: ReadonlyMap<ts.SourceFile, number> = new Map()

  constructor(
    checker: ts.TypeChecker, libraryFunctions: ReadonlyMap<ts.Symbol, string>,
    nativeDeclarations: string, caseSensitive: boolean, isStandardFile: (file: ts.SourceFile) => boolean,
  ) {
    this.bindings = new Bindings(checker, libraryFunctions, nativeDeclarations, caseSensitive, isStandardFile)
    this.values = new Values(checker, isStandardFile)
  }

  modules(graph: ModuleGraph, displayPath: (file: string) => string): Statement[] {
    const { entry, modules: files, dependencies, dynamicImports, projectImports, projectAliases, components, jsonModules } = graph
    this.moduleFiles = new Set(files)
    const index = new Map(files.map((file, ordinal) => [file, ordinal + 1]))
    this.moduleIndices = index
    this.projectImports = projectImports
    this.projectAliases = projectAliases
    for (const file of files) this.bindings.analyzeIterations(file)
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
      return [...this.classKeyTable(), ...this.namespaceFunctions, ...statements]
    }
    this.runtime.add('moduleEvaluation')
    this.dynamicImports = new Map([...dynamicImports].map(([call, targets]) =>
      [call, targets.map((target) => ({ ...target, index: index.get(target.file)! }))]))
    const declarations: Statement[] = []
    const elements = files.map((file, ordinal) => {
      const initializer = this.moduleInitializer(file, asynchronous[ordinal]!, declarations, jsonModules.get(file))
      const required = (dependencies.get(file) ?? []).map((source): Expression => ({ kind: 'number', value: index.get(source)! }))
      return call(name('ts_runtime_Module'), [
        { kind: 'string', value: displayPath(file.fileName) }, name(initializer),
        { kind: 'boolean', value: asynchronous[ordinal]! }, { kind: 'array', elements: required },
        { kind: 'number', value: components.get(file) ?? 0 },
      ])
    })
    return [...this.classKeyTable(), ...this.namespaceFunctions, ...declarations,
      { kind: 'expression', expression: call(name('ts_runtime_evaluateModules'), [
        { kind: 'array', elements }, { kind: 'number', value: index.get(entry)! },
      ]) }]
  }

  private classKeyTable(): Statement[] {
    if (!this.runtime.has('classKey') && !this.runtime.has('objectPrototype') &&
        !this.runtime.has('propertyDescriptors') && !this.runtime.has('dynamicDispatch') &&
        !this.runtime.has('arrayKeys') && !this.runtime.has('arrayHas') && !this.runtime.has('dynamicEnumeration') &&
        !this.runtime.has('recordSpread') && !this.runtime.has('recordSpreadInto')) return []
    const keys: Expression[] = []
    for (const [source, target] of this.bindings.classKeys()) {
      keys.push({ kind: 'string', value: source }, { kind: 'string', value: target })
    }
    return [{
      kind: 'function', name: 'ts_runtime_classKeys', parameters: [], globals: [],
      body: [{ kind: 'return', value: call(name('Map'), [{ kind: 'spread', value: { kind: 'array', elements: keys } }]) }],
    }]
  }

  private module(source: ts.SourceFile): Statement[] {
    const scope: Scope = { kind: 'global', callbacks: [], globals: new Set() }
    const hoisted = this.hoistVars(source, scope)
    const body = this.statements(source.statements, scope)
    return [...scope.callbacks, ...hoisted, ...body]
  }

  private moduleInitializer(file: ts.SourceFile, async: boolean, declarations: Statement[], json?: JsonValue): string {
    const bindings = new Set<string>()
    const hoisted = new Set(varDeclarations(file).map((node) => this.bindings.identifier(node)))
    for (const binding of hoisted) bindings.add(binding)
    const collect = (node: ts.Statement): void => {
      if (hasModifier(node, ts.SyntaxKind.DeclareKeyword)) return
      if (ts.isModuleDeclaration(node) && node.body) {
        if (ts.isModuleBlock(node.body)) node.body.statements.forEach(collect)
        else if (ts.isModuleDeclaration(node.body)) collect(node.body)
      } else if (ts.isVariableStatement(node)) {
        for (const declaration of node.declarationList.declarations) {
          for (const binding of bindingIdentifiers(declaration.name)) bindings.add(this.bindings.identifier(binding))
        }
      } else if (ts.isEnumDeclaration(node)) {
        if (!hasModifier(node, ts.SyntaxKind.ConstKeyword)) bindings.add(this.bindings.identifier(node.name))
      } else if (ts.isClassDeclaration(node) && !this.nativeClass(node)) {
        bindings.add(this.classBinding(node))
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
    const body = jsonBinding !== undefined
      ? [this.initializeBinding(jsonBinding, this.jsonValue(json!, originalJsonFile(file)), scope)]
      : async ? this.suspensionStatements(file.statements, scope) : this.syncStatements(file.statements, scope)
    declarations.push({
      kind: 'function', name: initializer, parameters: asyncResult ? [{ name: asyncResult }] : [],
      globals: [...scope.globals], body: this.continuationBody(scope, body),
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
      if (Object.is(value, -0)) return this.numberConstant('negativeZero')
      if (!Number.isFinite(value)) return this.numberConstant(value > 0 ? 'positiveInfinity' : 'negativeInfinity')
      return { kind: 'number', value }
    }
    if (Array.isArray(value)) return { kind: 'array', elements: value.map((item) => this.jsonValue(item, file)) }
    this.runtime.add('recordMap')
    return { kind: 'record', fields: Object.entries(value).map(([key, data]) => ({
      key: checkString(key), value: this.jsonValue(data, file),
    })) }
  }

  private initializeBinding(binding: string, value: Expression, scope: Scope): Statement {
    if (scope.module?.bindings.has(binding)) {
      scope.globals.add(binding)
      return { kind: 'assignment', name: binding, value }
    }
    if (scope.sharedBindings?.has(binding)) return { kind: 'assignment', name: binding, value }
    return { kind: 'declaration', scope: scope.kind, name: binding, value }
  }

  private statements(nodes: readonly ts.Statement[], scope: Scope): Statement[] {
    const body: Statement[] = []
    for (const [index, node] of nodes.entries()) {
      if (ts.isVariableStatement(node) && node.declarationList.flags & ts.NodeFlags.Using) {
        if ((node.declarationList.flags & ts.NodeFlags.AwaitUsing) === ts.NodeFlags.AwaitUsing) return unsupported(node)
        const resources = node.declarationList.declarations.map((declaration) => {
          if (!ts.isIdentifier(declaration.name) || !declaration.initializer) return unsupported(declaration)
          return {
            binding: this.bindings.identifier(declaration.name),
            value: this.expression(declaration.initializer, scope),
            source: sourcePosition(declaration),
          }
        })
        const rest = this.statements(nodes.slice(index + 1), scope)
        return [...body, ...resources.reduceRight((body, resource) => this.usingResource(resource, body, scope), rest)]
      }
      body.push(...this.statement(node, scope))
    }
    return body
  }

  private usingResource(
    resource: { binding: string; value: Expression; source: ReturnType<typeof sourcePosition> },
    body: Statement[], scope: Scope,
  ): Statement[] {
    this.runtime.add('dispose')
    const failed = this.bindings.allocate('disposal_failed')
    const problem = this.bindings.allocate('disposal_error')
    const error = this.bindings.allocate('disposal_caught')
    const { binding, value, source } = resource
    return [
      { kind: 'declaration', scope: scope.kind, name: binding, value: call(name('ts_runtime_disposable'), [value]), source },
      { kind: 'declaration', scope: scope.kind, name: failed, value: { kind: 'boolean', value: false } },
      { kind: 'declaration', scope: scope.kind, name: problem, value: { kind: 'boolean', value: false } },
      {
        kind: 'try', body,
        catch: { binding: error, body: [
          { kind: 'assignment', name: failed, value: { kind: 'boolean', value: true } },
          { kind: 'assignment', name: problem, value: name(error) },
          { kind: 'throw', value: name(error) },
        ] },
        finally: [{
          kind: 'expression', expression: call(name('ts_runtime_dispose'), [name(binding), name(failed), name(problem)]), source,
        }],
      },
    ]
  }

  private statement(node: ts.Statement, scope: Scope): Statement[] {
    return this.lowerStatement(node, scope).map((statement) =>
      statement.source ? statement : { ...statement, source: sourcePosition(node) })
  }

  private lowerStatement(node: ts.Statement, scope: Scope): Statement[] {
    if (ts.isImportDeclaration(node) || ts.isInterfaceDeclaration(node) ||
        ts.isTypeAliasDeclaration(node) || ts.isEmptyStatement(node)) return []
    if (ts.isImportEqualsDeclaration(node)) {
      return ts.isExternalModuleReference(node.moduleReference) ? unsupported(node.moduleReference) : []
    }
    if (ts.isDebuggerStatement(node)) {
      return [{ kind: 'expression', expression: call(name('OutputDebug'), [{ kind: 'string', value: 'type-ahk debugger statement' }]) }]
    }
    if (ts.isExportDeclaration(node)) return []
    if (ts.isExportAssignment(node)) {
      if (node.isExportEquals) return unsupported(node)
      return [this.initializeBinding(this.bindings.defaultExport(node), this.expression(node.expression, scope), scope)]
    }
    if (ts.isBlock(node)) return this.statements(node.statements, scope)
    if (ts.isClassDeclaration(node)) {
      if (hasModifier(node, ts.SyntaxKind.DeclareKeyword)) return []
      if (this.nativeClass(node)) return this.classDeclaration(node, scope)
      return [this.initializeBinding(this.classBinding(node), this.runtimeClass(node, scope), scope)]
    }
    if (ts.isEnumDeclaration(node)) return this.enumDeclaration(node, scope)
    if (ts.isModuleDeclaration(node)) {
      if (hasModifier(node, ts.SyntaxKind.DeclareKeyword)) return []
      if (!ts.isIdentifier(node.name)) return unsupported(node.name)
      if (!node.body) return []
      if (ts.isModuleBlock(node.body)) return this.statements(node.body.statements, scope)
      return ts.isModuleDeclaration(node.body) ? this.statement(node.body, scope) : unsupported(node.body)
    }

    if (ts.isVariableStatement(node)) {
      if (hasModifier(node, ts.SyntaxKind.DeclareKeyword)) return []
      if (node.modifiers?.some((modifier) => modifier.kind !== ts.SyntaxKind.ExportKeyword)) {
        return unsupported(node)
      }
      return this.declarations(node.declarationList, scope)
    }

    if (ts.isFunctionDeclaration(node)) {
      if (!node.body) return []
      if (node.modifiers?.some((modifier) => modifier.kind !== ts.SyntaxKind.AsyncKeyword && modifier.kind !== ts.SyntaxKind.ExportKeyword &&
            modifier.kind !== ts.SyntaxKind.DefaultKeyword)) return unsupported(node)

      const moduleLevel = ts.isSourceFile(node.parent) || ts.isModuleBlock(node.parent)
      const anchor = scope.kind === 'local' && (!scope.module || !moduleLevel)
        ? scope.closureAnchor ??= this.bindings.allocate('closure')
        : undefined
      const label = node.name ? this.bindings.identifier(node.name) : this.bindings.defaultExport(node)
      const declarations = needsReceiver(node)
        ? this.receiverDeclarations(label, node, node.body, anchor)
        : [this.function(label, node, node.body, { ...(anchor && { anchor }) })]
      if (!scope.module && !isBlockFunction(node)) return declarations
      if (scope.module && moduleLevel) scope.module.declarations.push(...declarations)
      else scope.callbacks.push(...declarations)
      return []
    }

    if (ts.isExpressionStatement(node)) {
      const expression = node.expression
      if (scope.afterSuper && ts.isCallExpression(expression) && expression.expression.kind === ts.SyntaxKind.SuperKeyword) {
        return [{
          kind: 'expression', expression: call(this.superConstructor(scope), this.arguments(expression, scope)),
        }, ...scope.afterSuper()]
      }
      return [this.effect(expression, scope)]
    }

    if (ts.isReturnStatement(node)) {
      if (scope.asyncResult || scope.generator || scope.syncContinuation) {
        return this.suspensionReturn(scope, node.expression ? this.expression(node.expression, scope) : undefined)
      }
      return [node.expression
        ? { kind: 'return', value: this.expression(node.expression, scope) }
        : { kind: 'return', value: this.runtimeCall('undefined', []) }]
    }

    if (ts.isIfStatement(node)) {
      const test = this.truthy(node.expression, scope)
      return [{
        kind: 'if',
        test,
        then: this.branch(node.thenStatement, scope),
        ...(node.elseStatement ? { otherwise: this.branch(node.elseStatement, scope) } : {}),
      }]
    }

    if (ts.isWhileStatement(node)) {
      return [{
        kind: 'while', test: this.truthy(node.expression, scope), body: this.branch(node.statement, scope),
      }]
    }
    if (ts.isDoStatement(node)) {
      const exit = this.exitUnless(this.truthy(node.expression, scope), node.expression)
      return this.loopWithPrologue([exit], [], this.branch(node.statement, scope), scope)
    }
    if (ts.isForStatement(node)) {
      const { initializer, condition, incrementor, statement } = node
      const init = !initializer ? [] : ts.isVariableDeclarationList(initializer)
        ? this.declarations(initializer, scope) : [this.effect(initializer, scope)]
      const test = []
      if (condition) {
        test.push(this.exitUnless(this.truthy(condition, scope), condition))
      }
      const next = incrementor ? [this.effect(incrementor, scope)] : []
      return [...init, ...this.loopWithPrologue(next, test, this.branch(statement, scope), scope)]
    }
    if (ts.isForOfStatement(node)) {
      const kind = this.values.kind(node.expression)
      if (kind !== 'array' && kind !== 'string' &&
          (usesDynamicDispatch(kind) || kind === 'iterator' || this.values.isIterable(node.expression))) {
        return this.iteratorLoop(node, scope)
      }
      return [this.arrayLoop(node, scope)]
    }
    if (ts.isForInStatement(node)) return this.recordLoop(node, scope)
    if (ts.isBreakStatement(node) || ts.isContinueStatement(node)) {
      const { target, depth } = jumpDestination(node)
      const destination = scope.suspensionJumps?.get(target)
      const isBreak = ts.isBreakStatement(node)
      const jump = isBreak ? destination?.after : destination?.next
      return jump ? this.leaveRegion(this.continuation(jump.callback), scope.cleanup, jump.cleanup)
        : [{ kind: isBreak ? 'break' : 'continue', depth }]
    }
    if (ts.isLabeledStatement(node)) {
      const body = this.branch(node.statement, scope)
      return labeledIteration(node) ? body : [{ kind: 'once', body }]
    }
    if (ts.isSwitchStatement(node)) return this.switchStatement(node, scope)
    if (ts.isThrowStatement(node)) {
      const operand = node.expression
      if (ts.isIdentifier(operand) && this.bindings.isCatchBinding(operand)) {
        return [{ kind: 'throw', value: name(this.bindings.identifier(operand)) }]
      }
      return [{ kind: 'throw', value: this.expression(operand, scope) }]
    }
    if (ts.isTryStatement(node)) {
      const clause = node.catchClause
      const binding = clause?.variableDeclaration?.name
      const catchTarget = !binding ? undefined : ts.isIdentifier(binding)
        ? this.bindings.identifier(binding) : this.bindings.allocate('caught')
      const prepare = binding && catchTarget && !ts.isIdentifier(binding)
        ? this.unpackBinding(binding, name(catchTarget), scope) : []
      return [{
        kind: 'try', body: this.branch(node.tryBlock, scope),
        ...(clause && { catch: {
          ...(catchTarget && { binding: catchTarget }),
          body: [...prepare, ...this.branch(clause.block, scope)],
        } }),
        ...(node.finallyBlock && { finally: this.branch(node.finallyBlock, scope) }),
      }]
    }

    return unsupported(node)
  }

  private switchStatement(node: ts.SwitchStatement, scope: Scope): Statement[] {
    const discriminant = this.bindings.allocate('switch_value')
    const selected = this.bindings.allocate('switch_start')
    const number = (value: number): Expression => ({ kind: 'number', value })
    const clauses = node.caseBlock.clauses
    const tests: Statement[] = []
    let fallback = clauses.length + 1
    for (const [index, clause] of clauses.entries()) {
      if (!ts.isCaseClause(clause)) {
        fallback = index + 1
        continue
      }
      const noMatch = this.binary('==', name(selected), number(0))
      const equals = this.runtimeCall('strictEqual', [name(discriminant), this.expression(clause.expression, scope)])
      tests.push({
        kind: 'if', test: this.binary('&&', noMatch, equals),
        then: [{ kind: 'assignment', name: selected, value: number(index + 1) }],
        source: sourcePosition(clause),
      })
    }
    return [
      { kind: 'declaration', scope: scope.kind, name: discriminant, value: this.expression(node.expression, scope) },
      { kind: 'declaration', scope: scope.kind, name: selected, value: number(0) },
      ...tests,
      {
        kind: 'if', test: this.binary('==', name(selected), number(0)),
        then: [{ kind: 'assignment', name: selected, value: number(fallback) }],
      },
      { kind: 'once', body: clauses.map((clause, index) => ({
        kind: 'if', test: this.binary('<=', name(selected), number(index + 1)),
        then: this.statements(clause.statements, scope), source: sourcePosition(clause),
      })) },
    ]
  }

  private declarations(list: ts.VariableDeclarationList, scope: Scope): Statement[] {
    const { flags, declarations } = list
    if (flags & ts.NodeFlags.Using) return unsupported(list)
    return declarations.flatMap((declaration) => this.variableDeclaration(declaration, flags, scope))
  }

  private variableDeclaration(declaration: ts.VariableDeclaration, flags: ts.NodeFlags, scope: Scope): Statement[] {
    const { name, initializer } = declaration
    if (!(flags & ts.NodeFlags.BlockScoped)) {
      return initializer ? this.bindVar(name, this.expression(initializer, scope), scope) : []
    }
    const value = initializer ? this.expression(initializer, scope) : this.runtimeCall('undefined', [])
    return this.unpackBinding(name, value, scope)
  }

  private hoistVars(node: ts.Node, scope: Scope): Statement[] {
    const names = new Set(varDeclarations(node).filter((node) => !this.bindings.isParameter(node))
      .map((node) => this.bindings.identifier(node)))
    return [...names].map((name) => ({
      kind: 'declaration', scope: scope.kind, name, value: this.runtimeCall('undefined', []),
    }))
  }

  private bindVar(node: ts.BindingName, value: Expression, scope: Scope): Statement[] {
    return this.lowerBindingPattern(node, value, scope, (target, value) => {
      const name = this.bindings.identifier(target)
      if (scope.module?.bindings.has(name)) scope.globals.add(name)
      return { kind: 'assignment', name, value }
    })
  }

  private effect(node: ts.Expression, scope: Scope): Statement {
    return this.expressionEffect(node, this.expression(node, scope), scope)
  }

  private expressionEffect(node: ts.Node, value: Expression, scope: Scope): Statement {
    const source = sourcePosition(node)
    if (value.kind === 'call') return { kind: 'expression', expression: value, source }
    if (value.kind === 'assign-value') return { kind: 'assignment', name: value.name, value: value.value, source }
    if (value.kind === 'indexed-write') return { kind: 'indexed-assignment', target: value.target, value: value.value, source }
    if (value.kind === 'member-write') return { kind: 'member-assignment', target: value.target, value: value.value, source }
    return { kind: 'declaration', scope: scope.kind, name: this.bindings.allocate('discard'), value, source }
  }

  private exitUnless(test: Expression, node: ts.Expression): Statement {
    return { kind: 'if', test: { kind: 'unary', operator: '!', operand: test }, then: [{ kind: 'break' }], source: sourcePosition(node) }
  }

  private loopWithPrologue(
    next: Statement[], test: Statement[], body: Statement[], scope: Scope,
  ): Statement[] {
    const always: Expression = { kind: 'boolean', value: true }
    if (!next.length) return [{ kind: 'while', test: always, body: [...test, ...body] }]
    // AHK continue jumps to the beginning of its loop. Run the step there after the first pass.
    const first = this.bindings.allocate('first_iteration')
    return [
      { kind: 'declaration', scope: scope.kind, name: first, value: always },
      { kind: 'while', test: always, body: [
        { kind: 'if', test: name(first), then: [
          { kind: 'assignment', name: first, value: { kind: 'boolean', value: false } },
        ], otherwise: next },
        ...test, ...body,
      ] },
    ]
  }

  private branch(node: ts.Statement, scope: Scope): Statement[] {
    return ts.isBlock(node) ? this.statements(node.statements, scope) : this.statement(node, scope)
  }

  private enumDeclaration(node: ts.EnumDeclaration, scope: Scope): Statement[] {
    if (hasModifier(node, ts.SyntaxKind.DeclareKeyword) || hasModifier(node, ts.SyntaxKind.ConstKeyword)) return []
    const enumName = this.bindings.identifier(node.name)
    const object = name(enumName)
    const output: Statement[] = []
    if (!this.emittedEnums.has(enumName)) {
      output.push(this.initializeBinding(enumName, { kind: 'record', fields: [] }, scope))
      this.emittedEnums.add(enumName)
    }
    for (const member of node.members) {
      const key = this.propertyKey(member.name, scope)
      const constant = this.bindings.enumConstant(member)
      const source = sourcePosition(member)
      const initializer = constant === undefined && member.initializer
        ? this.expression(member.initializer, scope) : this.literalValue(constant, member)
      const value = this.bindings.allocate('enum_member')
      output.push({ kind: 'declaration', scope: scope.kind, name: value, value: initializer, source })
      const reverse = constant === undefined || typeof constant === 'number'
      output.push({ kind: 'indexed-assignment', target: { kind: 'indexed', object, index: key }, value: name(value), source })
      if (reverse) {
        output.push({
          kind: 'indexed-assignment',
          target: { kind: 'indexed', object, index: this.runtimeCall('enumKey', [name(value)]) },
          value: key, source,
        })
      }
    }
    return output
  }

  private literalValue(value: string | number | undefined, node: ts.Node): Expression {
    if (typeof value === 'string') return { kind: 'string', value }
    if (typeof value === 'number' && Number.isFinite(value)) return { kind: 'number', value }
    return unsupported(node)
  }

  private classBinding(node: ts.ClassDeclaration): string {
    return node.name ? this.bindings.identifier(node.name) : this.bindings.defaultExport(node)
  }

  private nativeClass(node: ts.ClassDeclaration): boolean {
    if (!ts.isSourceFile(node.parent) && !ts.isModuleBlock(node.parent)) return false
    if (hasModifier(node, ts.SyntaxKind.DeclareKeyword) || node.getSourceFile().isDeclarationFile) return false
    if (decoratorsOf(node).length || node.members.some((member) => decoratorsOf(member).length)) return false
    if (node.members.some((member) => hasModifier(member, ts.SyntaxKind.AccessorKeyword))) return false
    if (node.members.some((member) => ts.isConstructorDeclaration(member) && hasSuperExpression(member))) return false
    if (node.members.some((member) => member.name && ts.isComputedPropertyName(member.name) &&
        this.isDynamicClassKey(member.name.expression))) return false
    const computedSuper = (child: ts.Node): true | undefined => {
      if (ts.isClassLike(child) || ts.isTypeNode(child)) return undefined
      if (ts.isElementAccessExpression(child) && child.expression.kind === ts.SyntaxKind.SuperKeyword &&
          this.isDynamicClassKey(child.argumentExpression)) return true
      return ts.forEachChild(child, computedSuper)
    }
    if (node.members.some(computedSuper)) return false
    const base = classHeritage(node)
    if (!base) return true
    if (!ts.isIdentifier(base)) return false
    const declaration = this.bindings.symbol(base).valueDeclaration
    return !!declaration && ts.isClassDeclaration(declaration) && this.nativeClass(declaration)
  }

  private classDeclaration(node: ts.ClassDeclaration, scope: Scope): Statement[] {
    rejectDecorators(node)
    const className = this.classBinding(node)
    this.privateOwners.set(node, className)
    const parent = classHeritage(node)
    const base = parent && this.expression(parent, scope)
    if (base && (base.kind !== 'name' || this.values.kind(parent!) !== 'constructor')) return unsupported(parent!)
    const current = name('this')
    const constructorMember = {
      kind: 'method' as const, static: false, method: this.classConstructor(node, '__New', { receiver: current }, !!base),
    }
    const members: ClassDeclaration['members'][number][] = [constructorMember]
    const staticReceiver = name(className)
    const staticScope: Scope = { ...scope, receiver: staticReceiver }
    const staticBody = this.installPrivateMethods(node, staticReceiver, true)
    const properties = new Map<string, Extract<ClassDeclaration['members'][number], { kind: 'property' }>>()
    for (const member of node.members) {
      if (ts.isIndexSignatureDeclaration(member)) continue
      rejectDecorators(member)
      const isStatic = hasModifier(member, ts.SyntaxKind.StaticKeyword)
      if (ts.isClassStaticBlockDeclaration(member)) staticBody.push(...this.branch(member.body, staticScope))
      else if (ts.isPropertyDeclaration(member) && isStatic) {
        staticBody.push(...this.classField(member, staticReceiver, staticScope))
      } else if (ts.isMethodDeclaration(member) && member.body) {
        members.push({
          kind: 'method', static: isStatic,
          method: this.function(this.classMemberName(member.name), member, member.body, { receiver: current }),
        })
      } else if ((ts.isGetAccessorDeclaration(member) || ts.isSetAccessorDeclaration(member)) && member.body) {
        const property = this.classMemberName(member.name)
        const key = String(isStatic) + property
        const prior = properties.get(key)
        const accessor = ts.isGetAccessorDeclaration(member) ? 'get' : 'set'
        properties.set(key, {
          kind: 'property', static: isStatic, name: property,
          ...prior, [accessor]: this.function(property, member, member.body, { receiver: current }),
        })
      } else if (!ts.isConstructorDeclaration(member) && !ts.isMethodDeclaration(member) &&
          !ts.isPropertyDeclaration(member) && !ts.isSemicolonClassElement(member) && !ts.isAccessor(member)) {
        return unsupported(member)
      }
    }
    const declaration: ClassDeclaration = {
      kind: 'class', name: className, ...(base && { base: base.text }), members: [...members, ...properties.values()],
    }
    if (!scope.module) return [declaration, ...staticBody]
    scope.module.declarations.push({ ...declaration, source: sourcePosition(node) })
    return staticBody
  }

  private runtimeClass(node: ts.ClassLikeDeclaration, scope: Scope): Expression {
    this.runtime.add('runtimeClass')
    const factory = this.bindings.allocate('class_factory')
    const className = node.name ? this.bindings.identifier(node.name)
      : ts.isClassDeclaration(node) ? this.classBinding(node) : this.bindings.allocate('class_value')
    const parameters: FunctionDeclaration['parameters'][number][] = []
    const args: Expression[] = []
    const pass = (label: string, value: Expression): Expression => {
      const temporary = this.bindings.allocate(label)
      parameters.push({ name: temporary })
      args.push(value)
      return name(temporary)
    }
    const decoratorValues = (list: readonly ts.Decorator[], evaluation: Scope): Expression => ({
      kind: 'array', elements: list.map(({ expression }) => this.expression(expression, evaluation)),
    })
    const decorators = decoratorsOf(node)
    const classDecorators = decorators.length ? pass('decorators', decoratorValues(decorators, scope)) : undefined
    const original = classDecorators ? this.bindings.allocate('original_class') : className
    const parent = classHeritage(node)
    const parentValue = parent && this.unwrapAssignmentTarget(parent)
    const nullPrototype = parentValue?.kind === ts.SyntaxKind.NullKeyword
    const builtin = parentValue && this.classBuiltinBase(parentValue)
    const base = builtin ?? (!parentValue || nullPrototype ? name('Object') : this.classBase(parentValue, scope))
    const classValue = name(className)
    const suspensionKind = this.suspensionKind(scope)
    const hasSuspendedElements = scope.suspensionSites && node.members.some((member) => {
      return decoratorsOf(member).some(({ expression }) => containsSuspension(expression, suspensionKind)) ||
        !!member.name && ts.isComputedPropertyName(member.name) && containsSuspension(member.name.expression, suspensionKind)
    })
    // Suspended element expressions run as factory arguments in the enclosing continuation.
    const evaluationOwner = hasSuspendedElements ? this.bindings.allocate('class_before_elements') : original
    this.privateOwners.set(node, evaluationOwner)
    parameters.push({ name: original })
    const createClass = call(name('ts_runtime_createClass'), [
      base,
      { kind: 'boolean', value: nullPrototype },
      { kind: 'string', value: this.bindings.namedClassMember('name') },
      { kind: 'string', value: node.name?.text ?? (ts.isClassDeclaration(node) ? 'default' : '') },
    ])
    args.push(hasSuspendedElements ? { kind: 'assign-value', name: evaluationOwner, value: createClass } : createClass)
    const homeClass = name(original)
    const prototype = this.member(homeClass, 'Prototype')
    const receiver = this.bindings.allocate('receiver')
    const target: Scope = {
      kind: 'local', callbacks: [], globals: new Set(), receiver: classValue, superHome: homeClass,
    }
    const keys = new Map<ts.ClassElement, Expression>()
    const backing = new Map<ts.ClassElement, Expression>()
    const decorated = new Map<ts.ClassElement, ElementDecorators>()
    const setup: Statement[] = []
    const local = (label: string, value: Expression): Expression => {
      const binding = this.bindings.allocate(label)
      setup.push({ kind: 'declaration', scope: 'local', name: binding, value })
      return name(binding)
    }
    const list = (label: string): Expression => local(label, { kind: 'array', elements: [] })
    const hasDecorators = !!classDecorators || node.members.some((member) => decoratorsOf(member).length)
    const extras = hasDecorators ? {
      instance: list('instance_initializers'), static: list('static_initializers'), class: list('class_initializers'),
    } : undefined
    const evaluation: Scope = hasSuspendedElements ? scope : {
      kind: 'local', callbacks: target.callbacks, globals: target.globals,
      ...(scope.receiver && { receiver: scope.receiver }),
      ...(scope.superHome && { superHome: scope.superHome }),
      ...(scope.newTarget && { newTarget: scope.newTarget }),
    }
    const evaluateElement = hasSuspendedElements ? pass : local
    if (extras) {
      this.runtime.add('decorators')
    }
    for (const member of node.members) {
      const memberDecorators = decoratorsOf(member)
      const callbacks = memberDecorators.length
        ? evaluateElement('decorators', decoratorValues(memberDecorators, evaluation))
        : undefined
      const key = member.name
      if (!key) {
        if (callbacks) return unsupported(decoratorsOf(member)[0]!)
        continue
      }
      if (ts.isPropertyDeclaration(member) && hasModifier(member, ts.SyntaxKind.AccessorKeyword)) {
        backing.set(member, { kind: 'string', value: this.bindings.allocate('accessor_storage') })
        this.runtime.add('decorators')
      }
      // Decorator contexts need the source spelling before it is mapped to an AHK member.
      let displayName: Expression | undefined
      if (ts.isComputedPropertyName(key) && this.isDynamicClassKey(key.expression)) {
        if (callbacks) {
          displayName = evaluateElement('decorated_key', this.runtimeCall('propertyKey', [this.expression(key.expression, evaluation)]))
          this.runtime.add('classKey')
          keys.set(member, local('class_key', call(name('ts_runtime_classKey'), [displayName])))
        } else if (hasDecorators) {
          keys.set(member, evaluateElement('class_key', this.classKeyValue(key.expression, evaluation)))
        } else {
          keys.set(member, pass('class_key', this.classKeyValue(key.expression, scope)))
        }
      }
      if (!callbacks) continue
      if (!displayName && ts.isComputedPropertyName(key)) {
        const symbol = this.wellKnownSymbol(key.expression)
        if (symbol) displayName = this.symbolValue(symbol)
      }
      const field = ts.isPropertyDeclaration(member)
      decorated.set(member, {
        callbacks, displayName: displayName ?? { kind: 'string', value: classKey(key).text },
        extras: field ? list('field_extra_initializers')
          : hasModifier(member, ts.SyntaxKind.StaticKeyword) ? extras!.static : extras!.instance,
        ...(field && { initializers: list('field_initializers') }),
      })
    }
    this.privateOwners.set(node, original)
    const metadata = extras && local('decorator_metadata', call(name('ts_runtime_newDecoratorMetadata'), [homeClass]))
    const methods: Statement[] = []
    const staticBody = this.installPrivateMethods(node, homeClass, true)
    const applications: Statement[][] = [[], [], [], []]
    const installMethod = (home: Expression, property: Expression, callback: string, node: ts.Node): void => {
      methods.push({
        kind: 'expression', expression: call(name('ts_runtime_defineClassMethod'), [
          home, property, name(callback),
        ]), source: sourcePosition(node),
      })
    }
    const constructor = this.bindings.allocate('constructor')
    target.callbacks.push(this.classConstructor(node, constructor, {
      receiver: name(receiver), receiverParameter: receiver, superHome: prototype,
    }, !!parent, keys, decorated, extras?.instance, backing))
    installMethod(prototype, { kind: 'string', value: '__New' }, constructor, node)
    for (const member of node.members) {
      if (ts.isIndexSignatureDeclaration(member)) continue
      const isStatic = hasModifier(member, ts.SyntaxKind.StaticKeyword)
      const home = isStatic ? homeClass : prototype
      const decoration = decorated.get(member)
      const property: Expression | undefined = member.name && (keys.get(member) ??
        { kind: 'string', value: this.classMemberName(member.name) })
      if (ts.isClassStaticBlockDeclaration(member)) {
        staticBody.push(...this.branch(member.body, target))
      } else if (ts.isPropertyDeclaration(member)) {
        const storage = backing.get(member)
        if (storage) methods.push({
          kind: 'expression', expression: call(name('ts_runtime_defineAutoAccessor'), [home, property!, storage]),
          source: sourcePosition(member),
        })
        if (isStatic) staticBody.push(...this.classField(member, homeClass, target, property, decoration, storage))
      } else if ((ts.isMethodDeclaration(member) || ts.isAccessor(member)) && member.body) {
        const callback = this.bindings.allocate('class_member')
        target.callbacks.push(this.function(callback, member, member.body, {
          receiver: name(receiver), receiverParameter: receiver, superHome: home,
        }))
        if (ts.isMethodDeclaration(member)) {
          installMethod(home, property!, callback, member)
        } else {
          methods.push({
            kind: 'expression', expression: call(name('ts_runtime_defineClassAccessor'), [
              home, property!, { kind: 'string', value: ts.isGetAccessorDeclaration(member) ? 'Get' : 'Set' }, name(callback),
            ]), source: sourcePosition(member),
          })
        }
      } else if (!ts.isConstructorDeclaration(member) && !ts.isMethodDeclaration(member) &&
          !ts.isSemicolonClassElement(member) && !ts.isAccessor(member)) {
        return unsupported(member)
      }
      if (!decoration || !property || !metadata) continue
      const kind = ts.isPropertyDeclaration(member) ? backing.has(member) ? 'accessor' : 'field' : ts.isMethodDeclaration(member) ? 'method'
        : ts.isGetAccessorDeclaration(member) ? 'getter' : 'setter'
      const privateOwner = member.name && ts.isPrivateIdentifier(member.name) ? homeClass
        : { kind: 'boolean' as const, value: false }
      const order = (kind === 'field' ? 2 : 0) + (isStatic ? 0 : 1)
      applications[order]!.push({
        kind: 'expression', source: sourcePosition(member), expression: call(name('ts_runtime_applyElementDecorators'), [
          home, property, decoration.callbacks, { kind: 'string', value: kind }, decoration.displayName,
          { kind: 'boolean', value: isStatic }, privateOwner, decoration.extras,
          decoration.initializers ?? { kind: 'boolean', value: false }, metadata,
        ]),
      })
    }
    const classSetup: Statement[] = classDecorators && extras && metadata ? [{
      kind: 'declaration', scope: 'local', name: className,
      value: call(name('ts_runtime_applyClassDecorators'), [
        homeClass, classDecorators, { kind: 'string', value: node.name?.text ?? '' }, extras.class, metadata,
      ]),
    }] : []
    scope.callbacks.push({
      kind: 'function', name: factory, parameters, globals: [...target.globals],
      body: [
        ...target.callbacks, ...setup, ...methods, ...applications.flat(), ...classSetup,
        ...(metadata ? [{ kind: 'expression' as const,
          expression: call(name('ts_runtime_publishDecoratorMetadata'), [classValue, metadata]),
        }] : []),
        ...(extras ? [this.decoratorInitializers(homeClass, extras.static)] : []),
        ...staticBody,
        ...(classDecorators && extras ? [this.decoratorInitializers(classValue, extras.class)] : []),
        { kind: 'return', value: classValue },
      ],
      source: sourcePosition(node),
    })
    return call(name(factory), args)
  }

  private classBase(node: ts.Expression, scope: Scope): Expression {
    if (ts.isFunctionExpression(node) && !node.asteriskToken && !hasModifier(node, ts.SyntaxKind.AsyncKeyword)) {
      const newTarget = findInConstructorScope(node, (child) =>
        ts.isMetaProperty(child) && child.keywordToken === ts.SyntaxKind.NewKeyword)
      if (newTarget) return fail(newTarget, 'A function expression used as a superclass cannot inspect new.target.')
      const replacement = findInConstructorScope(node, (child) => {
        if (!ts.isReturnStatement(child) || !child.expression) return false
        return !['number', 'string', 'boolean', 'bigint', 'symbol', 'null', 'undefined'].includes(this.values.kind(child.expression))
      })
      if (replacement) {
        return fail(replacement, 'A function expression used as a superclass must return a primitive or initialize the receiver in place.')
      }
      return this.runtimeCall('functionClassBase', [
        this.expression(node, scope), { kind: 'string', value: this.bindings.namedClassMember('name') },
        { kind: 'string', value: node.name?.text ?? '' },
      ])
    }
    return this.expression(node, scope)
  }

  private classBuiltinBase(node: ts.Expression): Expression | undefined {
    if (!ts.isIdentifier(node) || !this.bindings.isStandard(node, node.text)) return
    const kind = node.text
    const literal = (value: string): Expression => ({ kind: 'string', value })
    const adapt = (
      base: string, initializer: string | undefined, methods: Readonly<Record<string, string | Expression>>,
      fields: Readonly<Record<string, string>> = {},
    ): Expression => {
      this.runtime.add('classKey')
      const entries = (members: Readonly<Record<string, string | Expression>>): Expression => call(name('Map'),
        Object.entries(members).flatMap(([key, value]) => [
          literal(this.bindings.namedClassMember(key)), typeof value === 'string' ? literal(value) : value,
        ]))
      return this.runtimeCall('builtinClass', [
        literal(kind), name(base), initializer ? name(initializer) : { kind: 'boolean', value: false },
        entries(methods), entries(fields),
      ])
    }
    switch (kind) {
      case 'Object': return name('Object')
      case 'Function': return adapt('Object', 'ts_runtime_superFunction', {})
      case 'Boolean': case 'Number':
        return adapt('Object', 'ts_runtime_super' + kind, {
          valueOf: name('ts_runtime_boxValue'),
          toString: name(kind === 'Number' ? 'ts_runtime_boxNumberString' : 'ts_runtime_boxString'),
        })
      case 'String':
        this.runtime.add('stringOperations')
        return adapt('ts_runtime_BoxedString', undefined, {}, { length: 'StringLength' })
      case 'Date':
        this.runtime.add('date')
        return adapt('ts_runtime_Date', undefined, {
          getTime: 'GetTime', toISOString: 'ToISOString', toJSON: 'ToJSON',
        })
      case 'RegExp':
        this.runtime.add('builtinRegExpClass')
        return adapt('ts_runtime_RegExp', 'ts_runtime_superRegExp', {
          exec: 'Exec', test: 'Test', toString: name('ts_runtime_builtinRegExpString'),
        }, {
          source: 'Source', flags: 'Flags', global: 'Global', ignoreCase: 'IgnoreCase', multiline: 'Multiline',
          dotAll: 'DotAll', sticky: 'Sticky', unicode: 'Unicode', unicodeSets: 'UnicodeSets', hasIndices: 'HasIndices',
          lastIndex: 'LastIndex',
        })
      case 'Error':
        this.runtime.add('builtinErrorClass')
        return adapt('Error', 'ts_runtime_superError', { toString: name('ts_runtime_builtinErrorString') })
      case 'Array':
        this.runtime.add('builtinArrayClass')
        return adapt('Array', 'ts_runtime_superArray', {
          push: name('ts_runtime_builtinArrayPush'), pop: name('ts_runtime_builtinArrayPop'),
        })
    }
  }

  private decoratorInitializers(receiver: Expression, initializers: Expression): Statement {
    return { kind: 'expression', expression: call(name('ts_runtime_runDecorators'), [receiver, initializers]) }
  }

  private classConstructor(
    node: ts.ClassLikeDeclaration, functionName: string, options: FunctionOptions & { receiver: Expression }, derived: boolean,
    keys?: ReadonlyMap<ts.ClassElement, Expression>, decorated?: ReadonlyMap<ts.ClassElement, ElementDecorators>,
    extras?: Expression, backing?: ReadonlyMap<ts.ClassElement, Expression>,
  ): FunctionDeclaration {
    const fields = node.members.filter((member): member is ts.PropertyDeclaration =>
      ts.isPropertyDeclaration(member) && !hasModifier(member, ts.SyntaxKind.StaticKeyword))
    const ctor = node.members.find((member): member is ts.ConstructorDeclaration =>
      ts.isConstructorDeclaration(member) && !!member.body)
    const initialize = (target: Scope): Statement[] => {
      const parameterFields = (ctor?.parameters ?? []).flatMap((parameter) =>
        ts.isIdentifier(parameter.name) && ts.isParameterPropertyDeclaration(parameter, parameter.parent)
          ? [{ parameter, key: this.bindings.classMember(parameter.name), value: this.bindings.identifier(parameter.name) }]
          : [],
      )
      const body = [
        ...this.installPrivateMethods(node, options.receiver, false),
        ...(extras ? [this.decoratorInitializers(options.receiver, extras)] : []),
        ...parameterFields.map(({ parameter, key }): Statement => ({
          kind: 'expression', expression: this.runtimeCall('defineField', [
            options.receiver, { kind: 'string', value: key }, this.runtimeCall('undefined', []),
          ]), source: sourcePosition(parameter),
        })),
        ...fields.flatMap((field) => this.classField(field, options.receiver, target,
          keys?.get(field), decorated?.get(field), backing?.get(field))),
      ]
      for (const { parameter, key, value } of parameterFields) {
        body.push({
          kind: 'expression', source: sourcePosition(parameter), expression: {
            kind: 'member-write', target: this.member(options.receiver, key), value: name(value),
          },
        })
      }
      return body
    }
    if (ctor?.body) {
      return this.function(functionName, ctor, ctor.body, {
        ...options, initialize, afterSuper: derived, captureNewTarget: usesNewTarget(ctor),
        expressionSuper: derived && hasSuperExpression(ctor),
      })
    }
    const target: Scope = {
      kind: 'local', callbacks: [], globals: new Set(), receiver: options.receiver,
      ...(options.superHome && { superHome: options.superHome }),
    }
    const rest = this.bindings.allocate('args')
    const parameters = options.receiverParameter ? [{ name: options.receiverParameter }] : []
    const body = initialize(target)
    return { kind: 'function', name: functionName, parameters, rest, globals: [...target.globals], body: [
      ...target.callbacks,
      ...(derived ? [{ kind: 'expression' as const, expression: call(this.superConstructor(target), [
        { kind: 'spread', value: name(rest) },
      ]) }] : []), ...body,
    ] }
  }

  private superConstructor(scope: Scope): Expression {
    return scope.superHome ? { kind: 'group', value: this.runtimeSuper(scope, { kind: 'string', value: '__New' }) }
      : this.member(name('super'), '__New')
  }

  private runtimeSuper(scope: Scope, property: Expression): Expression {
    return call(name('ts_runtime_superMethod'), [
      scope.superHome!, scope.receiver!, property,
    ])
  }

  private runtimeSuperKey(node: ts.Expression, scope: Scope): Expression | undefined {
    if (!scope.superHome ||
        (!ts.isPropertyAccessExpression(node) && !ts.isElementAccessExpression(node)) ||
        node.expression.kind !== ts.SyntaxKind.SuperKeyword) return undefined
    if (ts.isElementAccessExpression(node) && this.isDynamicClassKey(node.argumentExpression)) {
      return this.classKeyValue(node.argumentExpression, scope)
    }
    return { kind: 'string', value: this.classMemberName(ts.isPropertyAccessExpression(node) ? node.name : node.argumentExpression) }
  }

  private runtimeSuperWrite(scope: Scope, property: Expression, value: Expression): Expression {
    return call(name('ts_runtime_superWrite'), [scope.superHome!, scope.receiver!, property, value])
  }

  private classField(
    node: ts.PropertyDeclaration, receiver: Expression, scope: Scope, key?: Expression, decoration?: ElementDecorators,
    backing?: Expression,
  ): Statement[] {
    if (hasModifier(node, ts.SyntaxKind.DeclareKeyword) || hasModifier(node, ts.SyntaxKind.AbstractKeyword)) return []
    const initial = node.initializer ? this.expression(node.initializer, scope) : this.runtimeCall('undefined', [])
    const value = decoration?.initializers
      ? call(name('ts_runtime_runDecorators'), [receiver, decoration.initializers, initial]) : initial
    const define = backing ? this.runtimeCall('defineField', [receiver, backing, value]) : ts.isPrivateIdentifier(node.name)
      ? this.privateOperation('Field', node.name, receiver, [value])
      : this.runtimeCall('defineField', [receiver, key ?? { kind: 'string', value: this.classMemberName(node.name) }, value])
    return [{
      kind: 'expression', expression: define,
      source: sourcePosition(node),
    }, ...(backing && ts.isPrivateIdentifier(node.name) ? [{
      kind: 'expression' as const, expression: this.privateOperation('Install', node.name, receiver), source: sourcePosition(node),
    }] : []), ...(decoration ? [this.decoratorInitializers(receiver, decoration.extras)] : [])]
  }

  private installPrivateMethods(node: ts.ClassLikeDeclaration, receiver: Expression, isStatic: boolean): Statement[] {
    const installed = new Set<string>()
    const statements: Statement[] = []
    for (const member of node.members) {
      if ((!ts.isMethodDeclaration(member) && !ts.isAccessor(member)) || !member.body ||
          !ts.isPrivateIdentifier(member.name) || hasModifier(member, ts.SyntaxKind.StaticKeyword) !== isStatic) continue
      const key = this.bindings.classMember(member.name)
      if (installed.has(key)) continue
      installed.add(key)
      statements.push({
        kind: 'expression', expression: this.privateOperation('Install', member.name, receiver),
        source: sourcePosition(member.name),
      })
    }
    return statements
  }

  private privateOperation(
    operation: 'Has' | 'Field' | 'Install' | 'Receiver' | 'Write',
    member: ts.PrivateIdentifier, receiver: Expression, args: readonly Expression[] = [],
  ): Expression {
    const owner = this.privateOwners.get(this.bindings.privateOwner(member))
    if (!owner) return unsupported(member)
    this.runtime.add('privateMember')
    return call(name('ts_runtime_private' + operation), [
      receiver, name(owner), { kind: 'string', value: this.bindings.classMember(member) }, ...args,
    ])
  }

  private classMemberName(node: ts.PropertyName | ts.Expression): string {
    const expression = ts.isComputedPropertyName(node) ? node.expression : node
    const symbol = this.wellKnownSymbol(expression)
    if (symbol === 'dispose') return 'ts_dispose'
    if (symbol === 'asyncDispose') return 'ts_async_dispose'
    if (symbol) return 'ts_runtime_symbol_' + symbol
    return this.bindings.classMember(classKey(node))
  }

  private wellKnownSymbol(node: ts.Node): string | undefined {
    if (ts.isPropertyAccessExpression(node) && ts.isIdentifier(node.expression) &&
        this.bindings.isStandard(node.expression, 'Symbol') &&
        ['iterator', 'asyncIterator', 'dispose', 'asyncDispose', 'toPrimitive', 'metadata', 'toStringTag',
          'hasInstance', 'isConcatSpreadable', 'match', 'matchAll', 'replace', 'search', 'species', 'split', 'unscopables']
          .includes(node.name.text)) return node.name.text
  }

  private symbolValue(symbol: string): Expression {
    return this.runtimeCall('wellKnownSymbol', [{ kind: 'string', value: symbol }])
  }

  private isDynamicClassKey(node: ts.Expression): boolean {
    return !ts.isStringLiteralLike(node) && !ts.isNumericLiteral(node) && !this.wellKnownSymbol(node)
  }

  private classKeyValue(node: ts.Expression, scope: Scope): Expression {
    const kind = this.values.kind(node)
    if (kind !== 'string' && kind !== 'number' && kind !== 'symbol' && kind !== 'union' && kind !== 'opaque') {
      return unsupported(node)
    }
    this.runtime.add('classKey')
    return call(name('ts_runtime_classKey'), [this.expression(node, scope)])
  }

  private classBracketKey(
    node: ts.PropertyAccessExpression | ts.ElementAccessExpression, scope: Scope,
  ): Expression | undefined {
    return ts.isElementAccessExpression(node) && (this.isDynamicClassKey(node.argumentExpression) ||
        this.wellKnownSymbol(node.argumentExpression) === 'metadata')
      ? this.classKeyValue(node.argumentExpression, scope) : undefined
  }

  private readonly receiverBodies = new Map<ts.Node, string>()

  private receiverBody(node: ts.FunctionDeclaration | ts.FunctionExpression): string {
    let body = this.receiverBodies.get(node)
    if (!body) {
      body = this.bindings.allocate('receiver_body')
      this.receiverBodies.set(node, body)
    }
    return body
  }

  private receiverDeclarations(
    label: string, node: ts.FunctionDeclaration | ts.FunctionExpression, body: ts.Block, anchor?: string,
  ): FunctionDeclaration[] {
    const implementation = this.receiverBody(node)
    const receiver = this.bindings.allocate('receiver')
    const args = this.bindings.allocate('args')
    return [
      this.function(implementation, node, body, {
        receiver: name(receiver), receiverParameter: receiver, ...(anchor && { anchor }),
      }),
      {
        kind: 'function', name: label, parameters: [], rest: args, globals: [],
        body: [{ kind: 'return', value: call(name(implementation), [
          this.runtimeCall('undefined', []), { kind: 'spread', value: name(args) },
        ]) }],
      },
    ]
  }

  private function(
    functionName: string, node: FunctionNode, body: ts.ConciseBody, options: FunctionOptions = {},
  ): FunctionDeclaration {
    const scope: Scope = {
      kind: 'local', callbacks: [], globals: new Set(), ...(options.receiver && { receiver: options.receiver }),
      ...(options.superHome && { superHome: options.superHome }),
      ...(options.newTarget && { newTarget: options.newTarget }),
    }
    if (options.afterSuper) scope.afterSuper = () => options.initialize?.(scope) ?? []
    const hoisted = this.hoistVars(body, scope)
    const parameters: FunctionDeclaration['parameters'][number][] =
      options.receiverParameter ? [{ name: options.receiverParameter }] : []
    const defaults: Statement[] = []
    if (options.captureNewTarget) {
      this.runtime.add('construct')
      const target = this.bindings.allocate('new_target')
      defaults.push({ kind: 'declaration', scope: 'local', name: target, value: call(name('ts_runtime_newTarget'), []) })
      scope.newTarget = name(target)
    }
    if (options.expressionSuper) {
      const initialized = this.bindings.allocate('super_initialized')
      const initialize = this.bindings.allocate('initialize_derived')
      const receiver = scope.receiver!
      const home = scope.superHome!
      defaults.push({
        kind: 'declaration', scope: 'local', name: initialized, value: { kind: 'boolean', value: false },
      })
      const initializerScope: Scope = { ...scope, callbacks: [], globals: new Set() }
      const body = options.initialize?.(initializerScope) ?? []
      scope.callbacks.push({
        kind: 'function', name: initialize, parameters: [], globals: [...initializerScope.globals],
        body: [
          ...initializerScope.callbacks,
          { kind: 'assignment', name: initialized, value: { kind: 'boolean', value: true } },
          ...body,
          { kind: 'return', value: receiver },
        ],
      })
      delete scope.afterSuper
      scope.runSuper = (args) => ({
        kind: 'sequence', first: call(name('ts_runtime_invokeSuper'), [home, receiver, name(initialized), ...args]),
        last: call(name(initialize), []),
      })
    }
    let rest: string | undefined
    let canOmit = false
    for (const parameter of node.parameters) {
      rejectDecorators(parameter)
      const identifier = ts.isIdentifier(parameter.name) ? parameter.name : undefined
      if (identifier?.text === 'this') continue
      const binding = identifier ? this.bindings.identifier(identifier) : this.bindings.allocate('parameter')
      if (parameter.dotDotDotToken) {
        rest = binding
      } else {
        canOmit ||= !!(parameter.questionToken || parameter.initializer)
        parameters.push({ name: binding, ...(canOmit && { optional: true }) })
        if (canOmit) defaults.push(this.initializeParameter(binding, parameter, scope))
      }
      if (!identifier) defaults.push(...this.unpackBinding(parameter.name, name(binding), scope))
    }

    const isGenerator = 'asteriskToken' in node && !!node.asteriskToken
    const isAsync = hasModifier(node, ts.SyntaxKind.AsyncKeyword)
    if (isGenerator) {
      if (!ts.isBlock(body)) return unsupported(node)
      const step = this.generatorStart(scope, body.statements, isAsync)
      if (isAsync) this.runtime.add('iterator')
      this.runtime.add(isAsync ? 'asyncGenerator' : 'generator')
      if (options.anchor) defaults.unshift({ kind: 'assignment', name: options.anchor, value: name(options.anchor) })
      return {
        kind: 'function', name: functionName, parameters, ...(rest && { rest }), globals: [...scope.globals],
        body: [...scope.callbacks, ...defaults, ...hoisted, step, {
          kind: 'return', value: call(name(isAsync ? 'ts_runtime_AsyncGenerator' : 'ts_runtime_Generator'), [name(step.name)]),
        }], source: sourcePosition(node),
      }
    }
    if (isAsync) {
      const start = this.asyncStart(scope, body, defaults)
      if (options.anchor) {
        start.body.unshift({ kind: 'assignment', name: options.anchor, value: name(options.anchor) })
      }
      this.runtime.add('async')
      return {
        kind: 'function', name: functionName, parameters, ...(rest && { rest }), globals: [...scope.globals],
        body: [...scope.callbacks, ...hoisted, start, {
          kind: 'return', value: call(name('ts_runtime_asyncRun'), [name(start.name)]),
        }],
        source: sourcePosition(node),
      }
    }
    const prologue = options.afterSuper ? [] : options.initialize?.(scope) ?? []
    const statements: Statement[] = [
      ...prologue,
      ...(ts.isBlock(body) ? this.syncStatements(body.statements, scope) :
        [{ kind: 'return' as const, value: this.expression(body, scope), source: sourcePosition(body) }]),
    ]

    if (ts.isBlock(body) && !ts.isConstructorDeclaration(node) &&
        statements.at(-1)?.kind !== 'return' && statements.at(-1)?.kind !== 'throw') {
      statements.push({ kind: 'return', value: this.runtimeCall('undefined', []) })
    }

    // An AHK nested function needs a capture to get a fresh identity per outer call.
    if (options.anchor) statements.unshift({ kind: 'assignment', name: options.anchor, value: name(options.anchor) })
    if (scope.closureAnchor) statements.unshift({
      kind: 'declaration', scope: 'local', name: scope.closureAnchor, value: { kind: 'boolean', value: false },
    })
    return {
      kind: 'function', name: functionName, parameters, ...(rest && { rest }),
      globals: [...scope.globals], body: [...scope.callbacks, ...defaults, ...hoisted, ...statements],
      source: sourcePosition(node),
    }
  }

  private completeSuspension(scope: Scope, value?: Expression): Statement[] {
    const result = value ?? this.runtimeCall('undefined', [])
    const completed = scope.generator
      ? call(this.member(name(scope.generator), 'Finish'), [result])
      : result
    return this.leaveRegion(completed, scope.cleanup)
  }

  private suspensionReturn(scope: Scope, value?: Expression): Statement[] {
    return value && scope.asyncResult && scope.generator
      ? this.awaitValue(value, scope, (resolved, resumed) => this.completeSuspension(resumed, resolved))
      : this.completeSuspension(scope, value)
  }

  private suspensionKind(scope: Scope): SuspensionKind {
    return scope.generator ? scope.asyncResult ? 'both' : 'yield' : 'await'
  }

  private continuation(target: string, args: readonly Expression[] = []): Expression {
    const callback = name(target)
    const bound = args.length ? call(this.member(callback, 'Bind'), args) : callback
    return call(name('ts_runtime_Continuation'), [bound])
  }

  private jump(target: string, args?: readonly Expression[]): Statement[] {
    return [{ kind: 'return', value: this.continuation(target, args) }]
  }

  private leaveRegion(
    completion: Expression, cleanup: SuspensionCleanup | undefined, boundary?: SuspensionCleanup,
  ): Statement[] {
    const exited: SuspensionCleanup[] = []
    for (let region = cleanup; region && region !== boundary; region = region.parent) exited.push(region)
    const value = exited.reduceRight((pending, region) => this.continuation(region.callback, [pending]), completion)
    return [{ kind: 'return', value }]
  }

  private continuationBody(scope: Scope, body: readonly Statement[]): Statement[] {
    const anchor: Statement[] = scope.closureAnchor ? [{
      kind: 'declaration', scope: 'local', name: scope.closureAnchor, value: { kind: 'boolean', value: false },
    }] : []
    if (!scope.exceptionHandler) return [...scope.callbacks, ...anchor, ...body]
    const error = this.bindings.allocate('exception')
    return [...scope.callbacks, ...anchor, {
      kind: 'try', body, catch: { binding: error, body: this.jump(scope.exceptionHandler, [name(error)]) },
    }]
  }

  private asyncStart(outer: Scope, body: ts.ConciseBody, defaults: Statement[]) {
    const asyncResult = this.bindings.allocate('promise')
    const start = this.bindings.allocate('async_start')
    const scope = this.continuationScope({ ...outer, asyncResult })
    let statements: Statement[]
    if (ts.isBlock(body)) {
      statements = this.suspensionStatements(body.statements, scope)
    } else {
      statements = this.suspensionValue(body, scope, (value, resumed) => this.completeSuspension(resumed, value))
    }
    return {
      kind: 'function' as const, name: start, parameters: [{ name: asyncResult }],
      globals: [...new Set([...scope.globals, ...outer.globals])],
      body: this.continuationBody(scope, [...defaults, ...statements]),
    }
  }

  private continuationScope(outer: Scope): Scope {
    return {
      kind: 'local', callbacks: [], globals: new Set(),
      ...(outer.asyncResult && { asyncResult: outer.asyncResult }),
      ...(outer.generator && { generator: outer.generator }),
      ...(outer.syncContinuation && { syncContinuation: true }),
      ...(outer.receiver && { receiver: outer.receiver }),
      ...(outer.superHome && { superHome: outer.superHome }),
      ...(outer.newTarget && { newTarget: outer.newTarget }),
      ...(outer.suspensionJumps && { suspensionJumps: outer.suspensionJumps }),
      ...(outer.sharedBindings && { sharedBindings: outer.sharedBindings }),
      ...(outer.exceptionHandler && { exceptionHandler: outer.exceptionHandler }),
      ...(outer.cleanup && { cleanup: outer.cleanup }),
      ...(outer.module && { module: outer.module }),
      ...(outer.afterSuper && { afterSuper: outer.afterSuper }),
      ...(outer.runSuper && { runSuper: outer.runSuper }),
    }
  }

  private syncStatements(nodes: readonly ts.Statement[], scope: Scope): Statement[] {
    if (!nodes.some((node) => this.bindings.needsIterationScope(node))) return this.statements(nodes, scope)
    this.runtime.add('continuation')
    const entry = this.bindings.allocate('control_entry')
    this.continuationPhase(entry, { ...scope, syncContinuation: true }, (phase) => this.suspensionStatements(nodes, phase))
    return [{ kind: 'return', value: call(name('ts_runtime_runContinuation'), [call(name(entry), [])]) }]
  }

  private suspensionStatements(
    nodes: readonly ts.Statement[], scope: Scope,
    finish = (target: Scope): Statement[] => this.completeSuspension(target),
    resources?: string,
  ): Statement[] {
    const statements: Statement[] = []
    const functions = nodes.filter(isBlockFunction)
    if (functions.length) {
      const bindings = new Set(scope.sharedBindings)
      for (const node of nodes) {
        if (!ts.isVariableStatement(node) || !(node.declarationList.flags & ts.NodeFlags.BlockScoped)) continue
        for (const declaration of node.declarationList.declarations) {
          for (const identifier of bindingIdentifiers(declaration.name)) {
            const name = this.bindings.identifier(identifier)
            if (!bindings.has(name)) statements.push({ kind: 'declaration', scope: 'local', name })
            bindings.add(name)
          }
        }
      }
      scope.sharedBindings = bindings
      for (const declaration of functions) this.statement(declaration, scope)
      nodes = nodes.filter(node => !isBlockFunction(node))
    }
    const kind = this.suspensionKind(scope)
    const requiresContinuation = (node: ts.Node) => this.bindings.needsIterationScope(node) || containsSuspension(node, kind)
    for (const [index, node] of nodes.entries()) {
      const rest = (target: Scope) => this.suspensionStatements(nodes.slice(index + 1), target, finish, resources)
      if (ts.isVariableStatement(node) && node.declarationList.flags & ts.NodeFlags.Using) {
        const body = resources
          ? this.suspensionResourceDeclarations(node.declarationList, scope, resources, rest)
          : this.suspensionResourceRegion(nodes.slice(index), scope, finish)
        return [...statements, ...body]
      }
      const loop = suspendedLoop(node, requiresContinuation)
      if (loop) {
        const after = this.bindings.allocate('suspended_loop_after')
        this.continuationPhase(after, scope, rest)
        const body = ts.isForOfStatement(loop) || ts.isForInStatement(loop)
          ? this.suspendedEnumeration(loop, scope, after)
          : this.suspensionLoop(loop, scope, after)
        return [...statements, ...body]
      }
      if (ts.isTryStatement(node) && requiresContinuation(node)) {
        const after = this.bindings.allocate('after_try')
        this.continuationPhase(after, scope, rest)
        return [...statements, ...this.suspendedTry(node, scope, after)]
      }
      if ((ts.isSwitchStatement(node) || ts.isLabeledStatement(node)) && requiresContinuation(node)) {
        const after = this.bindings.allocate(ts.isSwitchStatement(node) ? 'after_switch' : 'after_label')
        this.continuationPhase(after, scope, rest)
        const target = this.suspensionJumpScope(scope, node, after)
        const body = ts.isSwitchStatement(node)
          ? this.suspendedSwitch(node, target, after)
          : this.suspensionStatements([node.statement], target, () => this.jump(after))
        return [...statements, ...body]
      }
      if ((ts.isIfStatement(node) || ts.isBlock(node)) && requiresContinuation(node)) {
        const continuation = this.bindings.allocate('after_branch')
        this.continuationPhase(continuation, scope, rest)
        const join = () => this.jump(continuation)
        if (ts.isBlock(node)) return [...statements, ...this.suspensionStatements(node.statements, scope, join)]
        const statementsIn = (branch: ts.Statement) => ts.isBlock(branch) ? branch.statements : [branch]
        return [...statements, ...this.suspensionValue(node.expression, scope, (condition, target) => [{
          kind: 'if', test: condition,
          then: this.suspensionStatements(statementsIn(node.thenStatement), target, join),
          otherwise: node.elseStatement
            ? this.suspensionStatements(statementsIn(node.elseStatement), target, join) : join(),
          source: sourcePosition(node),
        }], true)]
      }
      if (containsSuspension(node, kind)) {
        if (ts.isClassDeclaration(node)) {
          return [...statements, ...this.suspensionExpression(scope, (phase) => this.runtimeClass(node, phase), (value, resumed) => [
            { ...this.initializeBinding(this.classBinding(node), value, resumed), source: sourcePosition(node) },
            ...rest(resumed),
          ])]
        }
        if (ts.isExportAssignment(node) && !node.isExportEquals) {
          const binding = this.bindings.defaultExport(node)
          return [...statements, ...this.suspensionValue(node.expression, scope, (value, resumed) => [
            { ...this.initializeBinding(binding, value, resumed), source: sourcePosition(node) },
            ...rest(resumed),
          ])]
        }
        if (ts.isVariableStatement(node)) {
          return [...statements, ...this.suspensionDeclarations(node.declarationList, scope, rest)]
        }
        if (ts.isExpressionStatement(node)) {
          return [...statements, ...this.suspensionValue(node.expression, scope, (value, resumed) => [
            this.expressionEffect(node.expression, value, resumed), ...rest(resumed),
          ])]
        }
        if (ts.isReturnStatement(node) && node.expression) {
          return [...statements, ...this.suspensionValue(node.expression, scope, (value, resumed) =>
            this.suspensionReturn(resumed, value))]
        }
        if (ts.isThrowStatement(node)) {
          return [...statements, ...this.suspensionValue(node.expression, scope, (value) => [
            { kind: 'throw', value, source: sourcePosition(node) },
          ])]
        }
      }
      statements.push(...this.statement(node, scope))
    }
    const last = statements.at(-1)?.kind
    return last === 'return' || last === 'throw' ? statements : [...statements, ...finish(scope)]
  }

  private suspensionResourceRegion(
    nodes: readonly ts.Statement[], scope: Scope, finish: (resumed: Scope) => Statement[],
  ): Statement[] {
    const async = nodes.some((node) => ts.isVariableStatement(node) &&
      (node.declarationList.flags & ts.NodeFlags.AwaitUsing) === ts.NodeFlags.AwaitUsing)
    return this.resourceRegion(scope, async, (phase, stack, done) =>
      this.suspensionStatements(nodes, phase, done, stack), finish)
  }

  private resourceRegion(
    scope: Scope, async: boolean,
    body: (phase: Scope, stack: string, finish: () => Statement[]) => Statement[],
    finish: (resumed: Scope) => Statement[],
  ): Statement[] {
    const stack = this.bindings.allocate('resources')
    const enter = this.bindings.allocate('resource_enter')
    const after = this.bindings.allocate('after_resources')
    const close = this.bindings.allocate('dispose_resources')
    const onError = this.bindings.allocate('dispose_on_throw')
    const pending = this.bindings.allocate('completion')
    const error = this.bindings.allocate('exception')
    const failed = { kind: 'boolean', value: true } as const
    const succeeded = { kind: 'boolean', value: false } as const
    this.runtime.add(async ? 'asyncDispose' : 'dispose')

    const dispose = (phase: Scope, completion: Expression, failed: Expression, prior: Expression): Statement[] => {
      if (!async) return [{
        kind: 'return', value: call(name('ts_runtime_disposeStack'), [name(stack), completion, failed, prior]),
      }]
      const resume = this.bindings.allocate('disposal_result')
      const rejected = this.bindings.allocate('disposal_failed')
      const problem = this.bindings.allocate('disposal_error')
      this.continuationPhase(resume, phase, () => [
        { kind: 'if', test: name(rejected), then: [{ kind: 'throw', value: name(problem) }] },
        { kind: 'return', value: completion },
      ], [{ name: rejected }, { name: problem }])
      return [{
        kind: 'return', value: call(name('ts_runtime_disposeAsyncStack'), [
          name(stack), name(phase.asyncResult!), name(resume), failed, prior,
        ]),
      }]
    }
    this.continuationPhase(after, scope, finish)
    this.continuationPhase(close, scope, (phase) => dispose(phase, name(pending), succeeded, succeeded), [{ name: pending }])
    this.continuationPhase(onError, scope, (phase) => dispose(phase, succeeded, failed, name(error)), [{ name: error }])
    const guarded: Scope = {
      ...scope, exceptionHandler: onError,
      cleanup: { callback: close, ...(scope.cleanup && { parent: scope.cleanup }) },
    }
    this.continuationPhase(enter, guarded, (phase) =>
      body(phase, stack, () => this.jump(close, [this.continuation(after)])))
    return [
      { kind: 'declaration', scope: scope.kind, name: stack, value: { kind: 'array', elements: [] } },
      ...this.jump(enter),
    ]
  }

  private suspensionResourceDeclarations(
    list: ts.VariableDeclarationList, scope: Scope, stack: string, finish: (resumed: Scope) => Statement[],
  ): Statement[] {
    const async = (list.flags & ts.NodeFlags.AwaitUsing) === ts.NodeFlags.AwaitUsing
    if (async && !scope.asyncResult) return unsupported(list)
    const next = (index: number, target: Scope): Statement[] => {
      const declaration = list.declarations[index]
      if (!declaration) return finish(target)
      if (!ts.isIdentifier(declaration.name) || !declaration.initializer) return unsupported(declaration)
      const binding = this.bindings.identifier(declaration.name)
      return this.suspensionValue(declaration.initializer, target, (value, resumed) => [
        this.registerResource(declaration, binding, value, resumed, stack, async),
        ...next(index + 1, resumed),
      ])
    }
    return next(0, scope)
  }

  private registerResource(
    declaration: ts.VariableDeclaration, binding: string, value: Expression, scope: Scope, stack: string, async: boolean,
  ): Statement {
    return {
      ...this.initializeBinding(binding,
        call(name('ts_runtime_registerResource'), [name(stack), value, { kind: 'boolean', value: async }]), scope),
      source: sourcePosition(declaration),
    }
  }

  private suspendedSwitch(node: ts.SwitchStatement, scope: Scope, after: string): Statement[] {
    const clauses = node.caseBlock.clauses
    return this.suspensionValue(node.expression, scope, (value, target) => {
      const discriminant = this.bindings.allocate('switch_value')
      const enter = this.bindings.allocate('switch_enter')
      const localBindings = new Set<string>()
      for (const clause of clauses) for (const statement of clause.statements) {
        if (!ts.isVariableStatement(statement) || !(statement.declarationList.flags & ts.NodeFlags.BlockScoped)) continue
        for (const declaration of statement.declarationList.declarations) {
          for (const binding of bindingIdentifiers(declaration.name)) localBindings.add(this.bindings.identifier(binding))
        }
      }
      this.continuationPhase(enter, target, (entry) => {
        const bodies = clauses.map(() => this.bindings.allocate('case_body'))
        const selection = clauses.flatMap((clause, index) => ts.isCaseClause(clause)
          ? [{ clause, index, test: this.bindings.allocate('case_test') }] : [])
        const defaultIndex = clauses.findIndex(ts.isDefaultClause)
        const fallback = bodies[defaultIndex] ?? after
        const lexical = { ...entry, sharedBindings: new Set([...entry.sharedBindings ?? [], ...localBindings]) }
        for (const [index, clause] of clauses.entries()) {
          const next = bodies[index + 1] ?? after
          this.continuationPhase(bodies[index]!, lexical, (phase) =>
            this.suspensionStatements(clause.statements, phase, () => this.jump(next)))
        }
        for (const [position, { clause, index, test }] of selection.entries()) {
          const next = selection[position + 1]?.test ?? fallback
          this.continuationPhase(test, lexical, (phase) => this.suspensionValue(clause.expression, phase, (selected) => [{
            kind: 'if', test: this.runtimeCall('strictEqual', [name(discriminant), selected]),
            then: this.jump(bodies[index]!), otherwise: this.jump(next), source: sourcePosition(clause),
          }]))
        }
        return [
          ...[...localBindings].map((name): Statement => ({ kind: 'declaration', scope: 'local', name })),
          ...this.jump(selection[0]?.test ?? fallback),
        ]
      }, [{ name: discriminant }])
      return this.jump(enter, [value])
    })
  }

  private suspensionValue(
    node: ts.Expression, scope: Scope, then: (value: Expression, resumed: Scope) => Statement[], condition = false,
  ): Statement[] {
    const kind = this.suspensionKind(scope)
    const lower = (target: Scope) => condition ? this.truthy(node, target) : this.expression(node, target)
    if (!containsSuspension(node, kind)) return then(lower(scope), scope)
    return this.suspensionExpression(scope, lower, then)
  }

  private suspensionExpression(
    scope: Scope, lower: (target: Scope) => Expression, then: (value: Expression, resumed: Scope) => Statement[],
  ): Statement[] {
    const sites = new Map<Expression, SuspensionSite>()
    const lowering = { ...scope, suspensionSites: sites }
    const value = lower(lowering)
    if (lowering.closureAnchor) scope.closureAnchor = lowering.closureAnchor
    const globals = [...scope.globals]
    const inheritGlobals = (target: Scope) => {
      for (const global of globals) target.globals.add(global)
    }
    return evaluateSuspended(value, scope, sites, {
      allocate: (label) => this.bindings.allocate(label),
      suspend: (node, value, target, resume) => this.suspend(node, value, target, (value, resumed) => {
        inheritGlobals(resumed)
        return resume(value, resumed)
      }),
      iterate: (site, value, target, body, resume) => this.suspendedPatternIterator(site, value, target, (guarded, finish) => {
        inheritGlobals(guarded)
        return body(guarded, finish)
      },
        (result, resumed) => {
          inheritGlobals(resumed)
          return resume(result, resumed)
        }),
      join: (target, resume) => {
        const callback = this.bindings.allocate('expression_join')
        const value = this.bindings.allocate('expression_result')
        this.continuationPhase(callback, target, (phase) => {
          inheritGlobals(phase)
          return resume(name(value), phase)
        }, [{ name: value }])
        return (value) => this.jump(callback, [value])
      },
    }, then)
  }

  private suspendedPatternIterator(
    { cursor, source }: Extract<SuspensionSite, { kind: 'iterator' }>, value: Expression, scope: Scope,
    body: (guarded: Scope, finish: (value: Expression, resumed: Scope) => Statement[]) => Statement[],
    then: (value: Expression, resumed: Scope) => Statement[],
  ): Statement[] {
    const start = this.bindings.allocate('pattern_start')
    const after = this.bindings.allocate('pattern_after')
    const close = this.bindings.allocate('pattern_close')
    const onError = this.bindings.allocate('pattern_close_on_throw')
    const pending = this.bindings.allocate('completion')
    const error = this.bindings.allocate('exception')
    const closeCursor = this.member(name(cursor), 'Close')
    this.continuationPhase(close, scope, () => [
      { kind: 'expression', expression: call(closeCursor, []) },
      { kind: 'return', value: name(pending) },
    ], [{ name: pending }])
    this.continuationPhase(onError, scope, () => [
      { kind: 'expression', expression: call(closeCursor, [name(error)]) },
    ], [{ name: error }])
    this.continuationPhase(after, scope, (phase) => then({ kind: 'boolean', value: false }, phase))
    const guarded: Scope = {
      ...scope, exceptionHandler: onError,
      cleanup: { callback: close, ...(scope.cleanup && { parent: scope.cleanup }) },
    }
    this.continuationPhase(start, guarded, (phase) => body(phase, (result) => [
      { kind: 'declaration', scope: 'local', name: this.bindings.allocate('discard'), value: result },
      ...this.jump(close, [this.continuation(after)]),
    ]))
    return [
      { kind: 'declaration', scope: scope.kind, name: cursor, value: call(name('ts_runtime_PatternIterator'), [value]), source },
      ...this.jump(start),
    ]
  }

  private suspensionDeclarations(
    list: ts.VariableDeclarationList, scope: Scope, then: (resumed: Scope) => Statement[],
  ): Statement[] {
    if (list.flags & ts.NodeFlags.Using) return unsupported(list)
    const blockScoped = list.flags & ts.NodeFlags.BlockScoped
    const next = (index: number, target: Scope): Statement[] => {
      const declaration = list.declarations[index]
      if (!declaration) return then(target)
      const { initializer, name: binding } = declaration
      if (!initializer) return [
        ...this.variableDeclaration(declaration, list.flags, target), ...next(index + 1, target),
      ]
      return this.suspensionValue(initializer, target, (value, resumed) =>
        this.suspensionBinding(binding, value, resumed, !!blockScoped, (phase) => next(index + 1, phase)))
    }
    return next(0, scope)
  }

  private continuationPhase(
    phase: string, outer: Scope, lower: (phaseScope: Scope) => Statement[],
    parameters: FunctionDeclaration['parameters'] = [],
  ): void {
    const scope = this.continuationScope(outer)
    const body = lower(scope)
    outer.callbacks.push({
      kind: 'function', name: phase, parameters, globals: [...scope.globals], body: this.continuationBody(scope, body),
    })
  }

  private suspendedTry(node: ts.TryStatement, scope: Scope, after: string): Statement[] {
    const guarded = { ...scope }
    if (node.finallyBlock) {
      const block = node.finallyBlock
      const callback = this.bindings.allocate('finally')
      const pending = this.bindings.allocate('completion')
      this.continuationPhase(callback, scope, (phase) => this.suspensionStatements(
        block.statements, phase, () => [{ kind: 'return', value: name(pending) }],
      ), [{ name: pending }])
      const cleanup = { callback, ...(scope.cleanup && { parent: scope.cleanup }) }
      guarded.cleanup = cleanup

      const error = this.bindings.allocate('exception')
      const rethrow = this.bindings.allocate('rethrow')
      this.continuationPhase(rethrow, scope, () => [{ kind: 'throw', value: name(error) }], [{ name: error }])
      const onError = this.bindings.allocate('unwind')
      this.continuationPhase(onError, scope, () =>
        this.leaveRegion(this.continuation(rethrow, [name(error)]), cleanup, scope.cleanup), [{ name: error }])
      guarded.exceptionHandler = onError
    }

    const finish = (phase: Scope) => this.leaveRegion(this.continuation(after), phase.cleanup, scope.cleanup)
    if (node.catchClause) {
      const clause = node.catchClause
      const binding = clause.variableDeclaration?.name
      const error = binding && ts.isIdentifier(binding) ? this.bindings.identifier(binding) : this.bindings.allocate('caught')
      const callback = this.bindings.allocate('catch')
      this.continuationPhase(callback, guarded, (phase) => {
        const execute = (resumed: Scope) => this.suspensionStatements(clause.block.statements, resumed, finish)
        return binding && !ts.isIdentifier(binding)
          ? this.suspensionBinding(binding, name(error), phase, true, execute) : execute(phase)
      }, [{ name: error }])
      guarded.exceptionHandler = callback
    }
    const enter = this.bindings.allocate('try')
    this.continuationPhase(enter, guarded, (phase) => this.suspensionStatements(node.tryBlock.statements, phase, finish))
    return this.jump(enter)
  }

  private suspensionLoop(loop: SuspensionLoop, scope: Scope, after: string): Statement[] {
    const initializer = ts.isForStatement(loop) ? loop.initializer : undefined
    const increment = ts.isForStatement(loop) ? loop.incrementor : undefined
    const condition = ts.isForStatement(loop) ? loop.condition : loop.expression
    const prepare = (target: Scope, outside = target): Statement[] => {
      if (ts.isForStatement(loop) && initializer && ts.isVariableDeclarationList(initializer) &&
          initializer.flags & ts.NodeFlags.Let && this.bindings.needsIterationScope(loop)) {
        return this.capturedForLoop(loop, initializer, target, after)
      }
      const check = this.bindings.allocate('suspended_loop_check')
      const body = this.bindings.allocate('suspended_loop_body')
      const next = increment ? this.bindings.allocate('suspended_loop_next') : check
      const loopScope = this.suspensionJumpScope(target, loop, after, next, outside)
      const child = loop.statement
      this.continuationPhase(body, loopScope, (iteration) => this.suspensionStatements(
        ts.isBlock(child) ? child.statements : [child], iteration, () => this.jump(next),
      ))
      this.continuationPhase(check, loopScope, (checking) => {
        if (!condition) return this.jump(body)
        return this.suspensionValue(condition, checking, (test) => [{
          kind: 'if', test, then: this.jump(body),
          otherwise: this.leaveRegion(this.continuation(after), checking.cleanup, outside.cleanup),
          source: sourcePosition(condition),
        }], true)
      })
      if (increment) {
        this.continuationPhase(next, loopScope, (stepping) => this.suspensionValue(increment, stepping, (value, resumed) => [
          this.expressionEffect(increment, value, resumed), ...this.jump(check),
        ]))
      }
      return this.jump(ts.isDoStatement(loop) ? body : check)
    }
    if (!initializer) return prepare(scope)
    if (ts.isVariableDeclarationList(initializer)) {
      if (initializer.flags & ts.NodeFlags.Using) {
        const async = (initializer.flags & ts.NodeFlags.AwaitUsing) === ts.NodeFlags.AwaitUsing
        return this.resourceRegion(scope, async, (phase, stack) =>
          this.suspensionResourceDeclarations(initializer, phase, stack, (resumed) => prepare(resumed, scope)),
        () => this.jump(after))
      }
      return this.suspensionDeclarations(initializer, scope, prepare)
    }
    return this.suspensionValue(initializer, scope, (value, resumed) => [
      this.expressionEffect(initializer, value, resumed), ...prepare(resumed),
    ])
  }

  private capturedForLoop(
    loop: ts.ForStatement, initializer: ts.VariableDeclarationList, scope: Scope, after: string,
  ): Statement[] {
    const entry = this.bindings.allocate('iteration')
    const first = this.bindings.allocate('first_iteration')
    const bindings = initializer.declarations.flatMap(({ name }) => bindingIdentifiers(name))
      .map((binding) => this.bindings.identifier(binding))
    const values = bindings.map(name)
    const initial = { kind: 'boolean', value: true } as const
    const subsequent = { kind: 'boolean', value: false } as const
    this.continuationPhase(entry, scope, (iteration) => {
      const next = this.bindings.allocate('next_iteration')
      const check = this.bindings.allocate('iteration_test')
      const body = this.bindings.allocate('iteration_body')
      this.continuationPhase(next, iteration, () => this.jump(entry, [subsequent, ...values]))
      const loopScope = this.suspensionJumpScope(iteration, loop, after, next)
      const child = loop.statement
      this.continuationPhase(body, loopScope, (phase) => this.suspensionStatements(
        ts.isBlock(child) ? child.statements : [child], phase, () => this.jump(next),
      ))
      const { condition, incrementor } = loop
      this.continuationPhase(check, iteration, (phase) => condition
        ? this.suspensionValue(condition, phase, (test) => [{
          kind: 'if', test, then: this.jump(body), otherwise: this.jump(after), source: sourcePosition(condition),
        }], true)
        : this.jump(body))
      if (!incrementor) return this.jump(check)
      return [
        { kind: 'if', test: name(first), then: this.jump(check) },
        ...this.suspensionValue(incrementor, iteration, (value, resumed) => [
          this.expressionEffect(incrementor, value, resumed), ...this.jump(check),
        ]),
      ]
    }, [{ name: first }, ...bindings.map((name) => ({ name }))])
    return this.jump(entry, [initial, ...values])
  }

  private suspendedEnumeration(loop: EnumerationLoop, scope: Scope, after: string): Statement[] {
    const async = ts.isForOfStatement(loop) && !!loop.awaitModifier
    if (async && !scope.asyncResult) return unsupported(loop.awaitModifier!)
    const keys = ts.isForInStatement(loop)
    const kind = this.values.kind(loop.expression)
    const iterator = ts.isForOfStatement(loop) && kind !== 'array' && kind !== 'string' &&
      (usesDynamicDispatch(kind) || kind === 'iterator' || async && kind === 'async-iterator' ||
        this.values.isIterable(loop.expression, async))
    if (!iterator && kind !== 'array' && kind !== (keys ? 'record' : 'string') &&
        (!keys || !usesDynamicDispatch(kind))) return unsupported(loop.expression)

    const prepare = (value: Expression, target: Scope): Statement[] => {
      if (ts.isForOfStatement(loop) && (async || iterator)) {
        const source = this.iterationSource(value, async)
        return this.suspendedIterator(loop, source, target, after)
      }
      const source = this.bindings.allocate('enumeration_source')
      const items = this.bindings.allocate('enumeration_items')
      const index = this.bindings.allocate('enumeration_index')
      const item = this.bindings.allocate('enumeration_item')
      const step = this.bindings.allocate('enumeration_step')
      const iterationScope = this.suspensionJumpScope(target, loop, after, step)
      const child = loop.statement
      const zero: Expression = { kind: 'number', value: 0 }
      const one: Expression = { kind: 'number', value: 1 }
      this.continuationPhase(step, iterationScope, (phase) => [
        {
          kind: 'if', test: this.binary('>=', name(index), this.member(name(items), 'Length')),
          then: this.jump(after),
        },
        { kind: 'declaration', scope: phase.kind, name: item, value: this.runtimeCall('arrayAt', [name(items), name(index)]) },
        { kind: 'assignment', name: index, value: this.binary('+', name(index), one) },
        ...(keys ? [{
          kind: 'if' as const,
          test: { kind: 'unary' as const, operator: '!' as const,
            operand: this.enumerationHas(kind, name(item), name(source)) },
          then: this.jump(step),
        }] : []),
        ...this.iterationBody(loop.initializer, child, name(item), phase, step),
      ])
      const list = keys
        ? this.enumerationKeys(kind, name(source))
        : kind === 'string' ? this.runtimeCall('stringItems', [name(source)]) : name(source)
      return [
        { kind: 'declaration', scope: target.kind, name: source, value },
        { kind: 'declaration', scope: target.kind, name: items, value: list },
        { kind: 'declaration', scope: target.kind, name: index, value: zero },
        ...this.jump(step),
      ]
    }
    return this.suspensionValue(loop.expression, scope, prepare)
  }

  private iterationSource(value: Expression, asynchronous: boolean): Expression {
    this.runtime.add('iterator')
    if (asynchronous) this.runtime.add('asyncGenerator')
    return call(name(asynchronous ? 'ts_runtime_asyncIterator' : 'ts_runtime_syncIterator'), [value])
  }

  private suspensionJumpScope(
    scope: Scope, node: ts.Statement, after: string, next?: string, outside = scope,
  ): Scope {
    const jump = {
      ...(next && { next: { callback: next, ...(scope.cleanup && { cleanup: scope.cleanup }) } }),
      after: { callback: after, ...(outside.cleanup && { cleanup: outside.cleanup }) },
    }
    return { ...scope, suspensionJumps: new Map(scope.suspensionJumps).set(node, jump) }
  }

  private suspendedIterator(
    loop: ts.ForOfStatement, value: Expression, scope: Scope, after: string,
  ): Statement[] {
    const iterator = this.bindings.allocate('iterator')
    const step = this.bindings.allocate('iterator_next')
    const run = this.bindings.allocate('iterator_body')
    const close = this.bindings.allocate('iterator_close')
    const closeAfterThrow = this.bindings.allocate('iterator_close_on_throw')
    const pending = this.bindings.allocate('completion')
    const error = this.bindings.allocate('exception')
    const item = this.bindings.allocate('item')
    const iteration = this.bindings.allocate('iteration')
    const closeCall = call(this.member(name(iterator), 'Close'), [])
    const closeIterator: Statement = { kind: 'expression', expression: closeCall }
    const finishClose = (): Statement[] => [{ kind: 'return', value: name(pending) }]
    const rethrow = (): Statement[] => [{ kind: 'throw', value: name(error) }]
    this.continuationPhase(close, scope, (phase) => loop.awaitModifier
      ? this.awaitValue(closeCall, phase, finishClose)
      : [closeIterator, ...finishClose()], [{ name: pending }])
    this.continuationPhase(closeAfterThrow, scope, (phase) => loop.awaitModifier
      ? this.awaitValue(closeCall, phase, rethrow, rethrow)
      : [{ kind: 'try', body: [closeIterator], catch: { body: [] } }, ...rethrow()], [{ name: error }])
    const nextCall = call(this.member(name(iterator), 'Next'), [])
    const advance = (value: Expression): Statement[] => [
      { kind: 'if', test: call(name('ts_runtime_iteratorDone'), [value]), then: this.jump(after) },
      ...this.jump(run, [call(name('ts_runtime_iteratorValue'), [value])]),
    ]
    this.continuationPhase(step, scope, (phase) => loop.awaitModifier
      ? this.awaitValue(nextCall, phase, advance)
      : [{ kind: 'declaration', scope: phase.kind, name: iteration, value: nextCall }, ...advance(name(iteration))])
    const guarded: Scope = {
      ...scope, exceptionHandler: closeAfterThrow,
      cleanup: { callback: close, ...(scope.cleanup && { parent: scope.cleanup }) },
    }
    const bodyScope = this.suspensionJumpScope(guarded, loop, after, step, scope)
    const child = loop.statement
    this.continuationPhase(run, bodyScope, (phase) =>
      this.iterationBody(loop.initializer, child, name(item), phase, step), [{ name: item }])
    return [
      { kind: 'declaration', scope: scope.kind, name: iterator, value },
      ...this.jump(step),
    ]
  }

  private iterationBody(
    initializer: ts.ForInitializer, body: ts.Statement, value: Expression, scope: Scope, next: string,
  ): Statement[] {
    const statements = ts.isBlock(body) ? body.statements : [body]
    const finish = () => this.jump(next)
    if (ts.isVariableDeclarationList(initializer) && initializer.flags & ts.NodeFlags.Using) {
      const declaration = initializer.declarations[0]
      const async = (initializer.flags & ts.NodeFlags.AwaitUsing) === ts.NodeFlags.AwaitUsing
      if (!declaration || !ts.isIdentifier(declaration.name) || (async && !scope.asyncResult)) return unsupported(initializer)
      const binding = this.bindings.identifier(declaration.name)
      return this.resourceRegion(scope, async, (phase, stack, done) => [
        this.registerResource(declaration, binding, value, phase, stack, async),
        ...this.suspensionStatements(statements, phase, done),
      ], finish)
    }
    const execute = (phase: Scope) => this.suspensionStatements(statements, phase, finish)
    if (ts.isVariableDeclarationList(initializer)) {
      const [declaration] = initializer.declarations
      if (!declaration) return unsupported(initializer)
      return this.suspensionBinding(declaration.name, value, scope,
        !!(initializer.flags & ts.NodeFlags.BlockScoped), execute)
    }
    if (containsSuspension(initializer, this.suspensionKind(scope))) {
      return this.suspensionExpression(scope, (phase) => this.iterationAssignment(initializer, value, phase),
        (result, phase) => [this.expressionEffect(initializer, result, phase), ...execute(phase)])
    }
    return [...this.iterationBinding(initializer, value, scope), ...execute(scope)]
  }

  private generatorStart(outer: Scope, nodes: readonly ts.Statement[], async: boolean): FunctionDeclaration {
    const generator = this.bindings.allocate('generator')
    const operation = this.bindings.allocate('operation')
    const sent = this.bindings.allocate('sent')
    const step = this.bindings.allocate('step')
    const scope = this.continuationScope({ ...outer, generator, ...(async && { asyncResult: generator }) })
    const body = this.suspensionStatements(nodes, scope)
    return {
      kind: 'function', name: step, parameters: [{ name: generator }, { name: operation }, { name: sent }],
      globals: [...scope.globals],
      body: this.continuationBody(scope, body),
    }
  }

  private suspend(
    expression: SuspensionExpression, input: Expression, scope: Scope,
    then: (value: Expression, resumed: Scope) => Statement[],
  ): Statement[] {
    if (ts.isAwaitExpression(expression)) {
      return this.awaitValue(input, scope, then).map((statement) => ({ ...statement, source: sourcePosition(expression) }))
    }
    const resumed = this.continuationScope(scope)
    const callback = this.bindings.allocate('resume')
    const value = this.bindings.allocate('sent')
    const operation = this.bindings.allocate('operation')
    const parameters = [{ name: this.bindings.allocate('frame') }, { name: operation }, { name: value }]
    const frame = name(scope.generator!)
    const prologue: Statement[] = []
    let suspended: Expression
    prologue.push({
      kind: 'if', test: this.binary('==', name(operation), { kind: 'number', value: 1 }),
      then: this.completeSuspension(resumed, name(value)),
    }, {
      kind: 'if', test: this.binary('==', name(operation), { kind: 'number', value: 2 }),
      then: [{ kind: 'throw', value: name(value) }],
    })
    if (expression.asteriskToken) {
      const kind = expression.expression && this.values.kind(expression.expression)
      const async = !!scope.asyncResult
      if (!expression.expression || (kind !== 'array' && kind !== 'iterator' && kind !== 'string' &&
          !(async && kind === 'async-iterator') && !this.values.isIterable(expression.expression, async))) {
        return unsupported(expression)
      }
      const args = [frame, input, name(callback)]
      suspended = async ? call(name('ts_runtime_asyncYieldFrom'), args) : this.runtimeCall('yieldFrom', args)
    } else suspended = call(this.member(frame, 'Yield'), [name(callback), input])
    const body = [...prologue, ...then(name(value), resumed)]
    const source = sourcePosition(expression)
    scope.callbacks.push({
      kind: 'function', name: callback, parameters, globals: [...resumed.globals],
      body: this.continuationBody(resumed, body), source,
    })
    return [{ kind: 'return', value: suspended, source }]
  }

  private awaitValue(
    input: Expression, scope: Scope, then: (value: Expression, resumed: Scope) => Statement[],
    reject = (value: Expression, _resumed: Scope): Statement[] => [{ kind: 'throw', value }],
  ): Statement[] {
    const callback = this.bindings.allocate('resume')
    const state = this.bindings.allocate('promise_state')
    const value = this.bindings.allocate('resolved')
    this.continuationPhase(callback, scope, (phase) => [
      {
        kind: 'if', test: this.binary('==', name(state), { kind: 'number', value: 2 }),
        then: reject(name(value), phase),
      },
      ...then(name(value), phase),
    ], [{ name: state }, { name: value }])
    return [{ kind: 'return', value: call(name('ts_runtime_awaitValue'), [input, name(scope.asyncResult!), name(callback)]) }]
  }

  private initializeParameter(binding: string, parameter: ts.ParameterDeclaration, scope: Scope): Statement {
    const unset = { kind: 'unary', operator: '!', operand: call(name('IsSet'), [name(binding)]) } as const
    const undefinedValue = this.runtimeCall('undefined', [])
    const test = parameter.initializer ? this.binary('||', unset, this.binary('==', name(binding), undefinedValue)) : unset
    return {
      kind: 'if', test, then: [{
        kind: 'assignment', name: binding,
        value: parameter.initializer ? this.expression(parameter.initializer, scope) : undefinedValue,
      }], source: sourcePosition(parameter),
    }
  }

  private expression(node: ts.Expression, scope: Scope): Expression {
    if (scope.suspensionSites && (ts.isAwaitExpression(node) || ts.isYieldExpression(node))) {
      const placeholder = name('')
      scope.suspensionSites.set(placeholder, {
        kind: 'suspend', node,
        operand: node.expression ? this.expression(node.expression, scope) : this.runtimeCall('undefined', []),
      })
      return placeholder
    }
    if (ts.isParenthesizedExpression(node)) return this.expression(node.expression, scope)
    if (ts.isNonNullExpression(node)) return this.expression(node.expression, scope)
    if (ts.isAsExpression(node) || ts.isTypeAssertionExpression(node)) {
      const inner = node.expression
      if (this.values.isNever(node)) return this.expression(inner, scope)
      if (ts.isIdentifier(inner) && this.bindings.isCatchBinding(inner)) {
        return name(this.bindings.identifier(inner))
      }
      const from = this.values.kind(inner)
      const to = this.values.kind(node)
      if (to !== from && from !== 'opaque' && to !== 'opaque') return unsupported(node)
      return this.expression(inner, scope)
    }
    if (ts.isSatisfiesExpression(node) || ts.isExpressionWithTypeArguments(node)) return this.expression(node.expression, scope)
    if (ts.isMetaProperty(node)) {
      if (node.keywordToken === ts.SyntaxKind.NewKeyword) return scope.newTarget ?? this.runtimeCall('undefined', [])
      const index = this.moduleIndices.get(node.getSourceFile())
      if (index === undefined) return unsupported(node)
      return this.runtimeCall('importMeta', [{ kind: 'number', value: index }])
    }
    if (ts.isOptionalChain(node)) return this.chain(node, scope, (value) => value)
    if (node.kind === ts.SyntaxKind.ThisKeyword) return scope.receiver ?? this.runtimeCall('undefined', [])
    if (node.kind === ts.SyntaxKind.SuperKeyword) return scope.receiver ? name('super') : unsupported(node)
    if (node.kind === ts.SyntaxKind.NullKeyword) return this.runtimeCall('null', [])
    if (ts.isRegularExpressionLiteral(node)) {
      const { source, flags, chunks, surrogate } = prepareRegExp(node)
      this.runtime.add('regexp')
      const args: Expression[] = [{ kind: 'string', value: source }, { kind: 'string', value: flags }]
      if (chunks || surrogate !== undefined) {
        args.push({ kind: 'array', elements: (chunks ?? []).map((value) => ({ kind: 'string', value })) })
      }
      if (surrogate !== undefined) args.push({ kind: 'number', value: surrogate })
      return call(name('ts_runtime_RegExp'), args)
    }
    if (ts.isStringLiteral(node) || ts.isNoSubstitutionTemplateLiteral(node)) return this.stringValue(node)
    if (ts.isTemplateExpression(node)) return this.template(node, scope)
    if (ts.isTaggedTemplateExpression(node)) return this.taggedTemplate(node, scope)
    if (ts.isNumericLiteral(node)) {
      const value = Number(node.text)
      if (value === Infinity) return this.numberConstant('positiveInfinity')
      return { kind: 'number', value }
    }
    if (ts.isBigIntLiteral(node)) {
      const digits = BigInt(node.text.slice(0, -1).replaceAll('_', '')).toString()
      return this.bigInteger(digits)
    }
    if (node.kind === ts.SyntaxKind.TrueKeyword || node.kind === ts.SyntaxKind.FalseKeyword) {
      return { kind: 'boolean', value: node.kind === ts.SyntaxKind.TrueKeyword }
    }
    if (ts.isArrayLiteralExpression(node)) {
      this.values.require(node, 'array')
      return this.arrayElements(node.elements, scope)
    }
    if (ts.isObjectLiteralExpression(node)) return this.record(node, scope)
    if (ts.isClassExpression(node)) return this.runtimeClass(node, scope)
    if (ts.isPropertyAccessExpression(node) || ts.isElementAccessExpression(node)) {
      const symbol = this.wellKnownSymbol(node)
      if (symbol) return this.symbolValue(symbol)
      const symbolProperty = this.symbolProperty(node)
      if (symbolProperty) return symbolProperty
      if (ts.isIdentifier(node.expression) && this.bindings.isStandard(node.expression, 'SharedArrayBuffer')) {
        if (ts.isElementAccessExpression(node) && this.wellKnownSymbol(node.argumentExpression) === 'species') {
          return this.sharedBufferClass()
        }
        if (ts.isPropertyAccessExpression(node) && node.name.text === 'length') return { kind: 'number', value: 1 }
      }
      const prototype = this.values.builtInPrototype(node)
      if (prototype === 'Object') {
        return this.runtimeCall('objectPrototype', [])
      }
      if (prototype) {
        this.runtime.add('objectPrototype')
        return call(name('ts_runtime_builtInPrototype'), [{ kind: 'string', value: prototype }])
      }
      if (ts.isPropertyAccessExpression(node) && ts.isIdentifier(node.expression) &&
          this.bindings.isStandard(node.expression, 'Number')) {
        if (node.name.text === 'NaN') return this.numberConstant('nan')
        if (node.name.text === 'POSITIVE_INFINITY') return this.numberConstant('positiveInfinity')
        if (node.name.text === 'NEGATIVE_INFINITY') return this.numberConstant('negativeInfinity')
        const constant = numberConstants.get(node.name.text)
        if (constant !== undefined) return { kind: 'number', value: constant }
      }
      const superKey = this.runtimeSuperKey(node, scope)
      if (superKey) return this.runtimeSuper(scope, superKey)
      const member = ts.isPropertyAccessExpression(node) && this.bindings.namespaceMember(node)
      const constant = this.bindings.enumConstant(node)
      if (constant !== undefined) return this.literalValue(constant, node)
      return member ? this.reference(member) : this.readMember(node, scope, this.expression(node.expression, scope))
    }
    if (ts.isIdentifier(node)) return this.reference(node)
    if (ts.isArrowFunction(node) || ts.isFunctionExpression(node)) return this.callback(node, scope)
    if (ts.isCallExpression(node)) return this.call(node, scope)
    if (ts.isNewExpression(node)) {
      const intl = this.intlConstructor(node.expression)
      if (intl) {
        if (intl === 'Locale' && (node.arguments?.length !== 1 || node.arguments.some(ts.isSpreadElement))) {
          return fail(node, 'Intl.Locale accepts a single language tag.')
        }
        this.runtime.add(intlConstructors[intl])
        return call(name('ts_runtime_Intl' + intl), this.arguments(node, scope))
      }
      const errorClass = this.errorClass(node.expression)
      if (errorClass) return this.errorOperation('createError', [errorClass, ...this.arguments(node, scope)])
      if (ts.isIdentifier(node.expression) && this.bindings.isStandard(node.expression, 'Date')) {
        return call(this.dateClass(), this.arguments(node, scope))
      }
      if (ts.isIdentifier(node.expression) && this.bindings.isStandard(node.expression, 'Object')) {
        return this.runtimeCall('objectConvert', this.arguments(node, scope))
      }
      if (ts.isIdentifier(node.expression) && this.bindings.isStandard(node.expression, 'SharedArrayBuffer')) {
        if (node.arguments && (node.arguments.length > 1 || node.arguments.some(ts.isSpreadElement))) {
          return fail(node, 'SharedArrayBuffer accepts a fixed length in this runtime.')
        }
        return call(this.sharedBufferClass(), this.arguments(node, scope))
      }
      if (ts.isIdentifier(node.expression) && this.bindings.isStandard(node.expression, 'String')) {
        this.runtime.add('stringOperations')
        return call(name('ts_runtime_BoxedString'), this.arguments(node, scope))
      }
      if (ts.isIdentifier(node.expression) && (node.expression.text === 'Map' || node.expression.text === 'Set') &&
          this.bindings.isStandard(node.expression, node.expression.text)) {
        this.runtime.add('keyedCollections')
        return call(name(node.expression.text === 'Map' ? 'ts_runtime_JSMap' : 'ts_runtime_JSSet'), this.arguments(node, scope))
      }
      if (ts.isIdentifier(node.expression) && this.bindings.isStandard(node.expression, 'Promise')) {
        this.runtime.add('promiseMethods')
        return call(name('ts_runtime_newPromise'), this.arguments(node, scope))
      }
      if (ts.isIdentifier(node.expression) && this.bindings.isStandard(node.expression, 'Array')) {
        this.runtime.add('arrayFactory')
        return call(name('ts_runtime_arrayCreate'), this.arguments(node, scope))
      }
      if (!this.values.canConstruct(node.expression)) return unsupported(node)
      const args = this.arguments(node, scope)
      const constructor = this.expression(node.expression, scope)
      if (constructor.kind !== 'name' || !args.length) return this.runtimeCall('construct', [constructor, ...args])
      const saved = this.bindings.allocate('constructor_target')
      return {
        kind: 'sequence', first: { kind: 'assign-value', name: saved, value: constructor },
        last: this.runtimeCall('construct', [name(saved), ...args]),
      }
    }
    if (ts.isVoidExpression(node)) {
      return {
        kind: 'sequence', first: this.expression(node.expression, scope),
        last: this.runtimeCall('undefined', []),
      }
    }
    if (ts.isDeleteExpression(node)) {
      const target = node.expression
      if (!ts.isPropertyAccessExpression(target) && !ts.isElementAccessExpression(target)) return unsupported(target)
      if (ts.isElementAccessExpression(target) && this.values.kind(target.expression) === 'array') {
        return this.runtimeCall('arrayDelete', [
          this.expression(target.expression, scope), this.dataKey(target.argumentExpression, scope),
        ])
      }
      this.values.require(target.expression, 'record')
      const { target: field } = this.recordField(target, this.expression(target.expression, scope), scope)
      return this.runtimeCall('recordDelete', [field.object, field.index])
    }
    if (ts.isTypeOfExpression(node)) {
      const target = this.unwrapAssignmentTarget(node.expression)
      if (ts.isIdentifier(target) && this.bindings.isUnboundAmbient(target)) {
        return { kind: 'string', value: 'undefined' }
      }
      return this.runtimeCall('typeOf', [this.expression(node.expression, scope)])
    }
    if (ts.isConditionalExpression(node)) {
      return {
        kind: 'conditional', test: this.truthy(node.condition, scope),
        yes: this.expression(node.whenTrue, scope), no: this.expression(node.whenFalse, scope),
      }
    }
    if ((ts.isPrefixUnaryExpression(node) || ts.isPostfixUnaryExpression(node)) &&
        (node.operator === ts.SyntaxKind.PlusPlusToken || node.operator === ts.SyntaxKind.MinusMinusToken)) {
      return this.updateValue(node, scope)
    }
    if (ts.isPrefixUnaryExpression(node)) {
      if (node.operator === ts.SyntaxKind.ExclamationToken) {
        return { kind: 'unary', operator: '!', operand: this.truthy(node.operand, scope) }
      }
      const operator = node.operator === ts.SyntaxKind.PlusToken ? '+' :
        node.operator === ts.SyntaxKind.MinusToken ? '-' :
        node.operator === ts.SyntaxKind.TildeToken ? '~' : undefined
      if (!operator) return unsupported(node)
      const kind = this.values.kind(node.operand)
      const operand = this.expression(node.operand, scope)
      if (kind === 'number') {
        if (operator === '+') return operand
        if (operator === '-') return { kind: 'unary', operator, operand }
        return this.runtimeCall('bitwise', [{ kind: 'string', value: operator }, operand])
      }
      if (kind === 'bigint' && operator !== '+') {
        return this.bigBinary('-', this.bigInteger(operator === '-' ? '0' : '-1'), operand)
      }
      this.runtime.add('arithmetic')
      return call(name('ts_runtime_numericUnary'), [{ kind: 'string', value: operator }, operand])
    }
    if (ts.isBinaryExpression(node)) {
      const token = node.operatorToken.kind
      const compound = compoundOperators.get(token) ?? (logicalAssignment.has(token) ? token : undefined)
      if (token === ts.SyntaxKind.EqualsToken || compound !== undefined) return this.assignValue(node, scope, compound)
      if (token === ts.SyntaxKind.CommaToken) {
        return { kind: 'sequence', first: this.expression(node.left, scope), last: this.expression(node.right, scope) }
      }
      if (token === ts.SyntaxKind.QuestionQuestionToken) {
        return this.guard(this.expression(node.left, scope), this.expression(node.right, scope), (left) => left)
      }
      if (token === ts.SyntaxKind.AmpersandAmpersandToken || token === ts.SyntaxKind.BarBarToken) {
        return this.logical(node, scope, token === ts.SyntaxKind.AmpersandAmpersandToken)
      }
      if (token === ts.SyntaxKind.InstanceOfKeyword) {
        const errorClass = this.errorClass(node.right)
        if (errorClass) return this.runtimeCall('instanceOf', [this.expression(node.left, scope), errorClass])
        if (ts.isIdentifier(node.right) && this.bindings.isStandard(node.right, node.right.text)) {
          const builtin = node.right.text
          if (builtin === 'RegExp') {
            this.runtime.add('regexp')
            return this.runtimeCall('instanceOf', [this.expression(node.left, scope), name('ts_runtime_RegExp')])
          }
          if (builtin === 'Array' || builtin === 'Object') {
            return this.runtimeCall('instanceOf', [this.expression(node.left, scope), name(builtin)])
          }
          if (builtin === 'Function') {
            this.runtime.add('builtinClass')
            this.runtime.add('classKey')
            return call(name('ts_runtime_builtinFunctionInstance'), [this.expression(node.left, scope)])
          }
          if (builtin === 'Boolean' || builtin === 'Number') {
            const value = this.expression(node.left, scope)
            return this.runtimeCall('instanceOf', [value, this.classBuiltinBase(node.right)!])
          }
        }
        if (ts.isIdentifier(node.right) && this.bindings.isStandard(node.right, 'Date')) {
          return this.runtimeCall('instanceOf', [this.expression(node.left, scope), this.dateClass()])
        }
        if (ts.isIdentifier(node.right) && this.bindings.isStandard(node.right, 'SharedArrayBuffer')) {
          return this.runtimeCall('instanceOf', [this.expression(node.left, scope), this.sharedBufferClass()])
        }
        if (ts.isIdentifier(node.right) && this.bindings.isStandard(node.right, 'String')) {
          this.runtime.add('stringOperations')
          return this.runtimeCall('instanceOf', [this.expression(node.left, scope), name('ts_runtime_BoxedString')])
        }
        return this.orderedOperands(node, scope, (left, right) => this.runtimeCall('instanceOf', [left, right]))
      }
      if (token === ts.SyntaxKind.InKeyword) {
        if (ts.isPrivateIdentifier(node.left)) {
          return this.privateOperation('Has', node.left, this.expression(node.right, scope))
        }
        const container = this.values.kind(node.right)
        if (usesDynamicDispatch(container) || container === 'instance' || container === 'constructor' || container === 'callable') {
          return this.orderedOperands(node, scope, (left, right) => this.dynamicOperation('Has', [left, right]))
        }
        if (container !== 'array' && container !== 'record') return unsupported(node.right)
        return this.runtimeCall(container === 'array' ? 'arrayHas' : 'recordHas', [
          this.dataKey(node.left, scope), this.expression(node.right, scope),
        ])
      }
      if (token === ts.SyntaxKind.EqualsEqualsEqualsToken || token === ts.SyntaxKind.ExclamationEqualsEqualsToken ||
          token === ts.SyntaxKind.EqualsEqualsToken || token === ts.SyntaxKind.ExclamationEqualsToken) {
        return this.comparison(node, scope)
      }
      const relation = relationalOperators.get(token)
      if (relation) {
        const leftKind = this.values.kind(node.left)
        const rightKind = this.values.kind(node.right)
        return this.orderedOperands(node, scope, (left, right) => {
          if (leftKind === 'number' && rightKind === 'number') return this.binary(relation, left, right)
          if (leftKind === 'bigint' && rightKind === 'bigint') return this.bigBinary(relation, left, right)
          return this.runtimeCall('relational', [{ kind: 'string', value: relation }, left, right])
        })
      }
      const operator = arithmeticOperators.get(token)
      if (!operator) return unsupported(node.operatorToken)
      return this.orderedOperands(node, scope, (left, right) => this.arithmetic(node, operator, left, right))
    }
    return unsupported(node)
  }

  private bigInteger(digits: string): Expression {
    this.runtime.add('bigint')
    return call(name('ts_runtime_BigInt'), [{ kind: 'string', value: digits }])
  }

  private arithmetic(
    node: ts.BinaryExpression, operator: ArithmeticOperator, left: Expression, right: Expression,
  ): Expression {
    const leftKind = this.values.kind(node.left)
    const rightKind = this.values.kind(node.right)
    if (leftKind === 'number' && rightKind === 'number') return this.binary(operator, left, right)
    if (leftKind === 'bigint' && rightKind === 'bigint' && operator !== '>>>') {
      return this.bigBinary(operator, left, right)
    }
    const leftString = leftKind === 'string' && !this.isRegExpCapture(node.left)
    const rightString = rightKind === 'string' && !this.isRegExpCapture(node.right)
    if (operator === '+' && leftString && rightString) return this.binary('.', left, right)
    return this.runtimeCall('arithmetic', [{ kind: 'string', value: operator }, left, right])
  }

  private bigBinary(operator: string, left: Expression, right: Expression): Expression {
    this.runtime.add('bigint')
    return call(name('ts_runtime_bigints'), [{ kind: 'string', value: operator }, left, right])
  }

  private truthy(node: ts.Expression, scope: Scope): Expression {
    const value = this.expression(node, scope)
    return this.values.kind(node) === 'boolean' ? value : this.runtimeCall('truthy', [value])
  }

  private isRegExpCapture(node: ts.Expression): boolean {
    return ts.isElementAccessExpression(node) && this.values.isRegExpMatch(node.expression)
  }

  private toString(node: ts.Expression, scope: Scope): Expression {
    const value = this.expression(node, scope)
    if (value.kind === 'string') return value
    const kind = this.values.kind(node)
    if (['string', 'number', 'boolean', 'bigint', 'null', 'undefined'].includes(kind)) {
      return this.runtimeCall('toString', [value])
    }
    return this.runtimeCall('stringCoerce', [value])
  }

  private logical(node: ts.BinaryExpression, scope: Scope, and: boolean): Expression {
    const left = this.expression(node.left, scope)
    const right = this.expression(node.right, scope)
    if (this.values.kind(node.left) === 'boolean' && this.values.kind(node.right) === 'boolean') {
      return this.binary(and ? '&&' : '||', left, right)
    }
    const cached = this.bindings.allocate('logical')
    const value = name(cached)
    const test = this.runtimeCall('truthy', [value])
    return {
      kind: 'sequence', first: { kind: 'assign-value', name: cached, value: left },
      last: { kind: 'conditional', test, yes: and ? right : value, no: and ? value : right },
    }
  }

  private comparison(node: ts.BinaryExpression, scope: Scope): Expression {
    const { left, right, operatorToken } = node
    const token = operatorToken.kind
    const not = token === ts.SyntaxKind.ExclamationEqualsEqualsToken || token === ts.SyntaxKind.ExclamationEqualsToken
    const leftKind = this.values.kind(left)
    const rightKind = this.values.kind(right)
    return this.orderedOperands(node, scope, (lhs, rhs) => {
      let equal: Expression
      if (token === ts.SyntaxKind.EqualsEqualsToken || token === ts.SyntaxKind.ExclamationEqualsToken) {
        if (leftKind === 'null' || leftKind === 'undefined' || rightKind === 'null' || rightKind === 'undefined') {
          const cached = this.bindings.allocate('nullish_match')
          equal = {
            kind: 'sequence', first: { kind: 'assign-value', name: cached, value: this.isNullish(lhs) },
            last: this.binary('&&', this.isNullish(rhs), name(cached)),
          }
        } else equal = this.runtimeCall('looseEqual', [lhs, rhs])
      } else if (leftKind === rightKind && (leftKind === 'number' || leftKind === 'boolean')) {
        return this.binary(not ? '!==' : '==', lhs, rhs)
      } else {
        equal = this.runtimeCall('strictEqual', [lhs, rhs])
      }
      return not ? { kind: 'unary', operator: '!', operand: equal } : equal
    })
  }

  private orderedOperands(
    { left, right }: ts.BinaryExpression, scope: Scope,
    combine: (left: Expression, right: Expression) => Expression,
  ): Expression {
    const leftValue = this.expression(left, scope)
    const rhs = this.expression(right, scope)
    const saved = leftValue.kind === 'name' && rhs.kind !== 'name' &&
      rhs.kind !== 'string' && rhs.kind !== 'number' && rhs.kind !== 'boolean'
      ? this.bindings.allocate('left_operand') : undefined
    const result = combine(saved ? name(saved) : leftValue, rhs)
    return saved ? {
      kind: 'sequence', first: { kind: 'assign-value', name: saved, value: leftValue }, last: result,
    } : result
  }

  private isNullish(value: Expression): Expression {
    this.runtime.add('null')
    this.runtime.add('undefined')
    return this.runtimeCall('isNullish', [value])
  }

  private guard(
    receiver: Expression, fallback: Expression, next: (value: Expression) => Expression,
  ): Expression {
    const cached = this.bindings.allocate('receiver')
    return {
      kind: 'sequence', first: { kind: 'assign-value', name: cached, value: receiver },
      last: { kind: 'conditional', test: this.isNullish(name(cached)), yes: fallback, no: next(name(cached)) },
    }
  }

  private chain(node: ts.Expression, scope: Scope, use: (value: Expression) => Expression): Expression {
    if (!ts.isOptionalChain(node)) return use(this.expression(node, scope))
    if (ts.isNonNullExpression(node)) return this.chain(node.expression, scope, use)
    if (ts.isCallExpression(node)) {
      let member: ts.Expression = node.expression
      if (node.questionDotToken) {
        while (ts.isParenthesizedExpression(member) || ts.isNonNullExpression(member)) member = member.expression
      }
      if (ts.isPropertyAccessExpression(member) || ts.isElementAccessExpression(member)) {
        const kind = ts.isPropertyAccessExpression(member) && ts.isPrivateIdentifier(member.name)
          ? 'instance' : this.values.kind(member.expression, true)
        if (usesDynamicDispatch(kind)) {
          const invoke = (receiver: Expression) =>
            this.callDynamicMember(member, this.arguments(node, scope), receiver, scope, use, !!node.questionDotToken)
          return this.chain(member.expression, scope, (receiver) =>
            member.questionDotToken ? this.guard(receiver, this.runtimeCall('undefined', []), invoke) : invoke(receiver))
        }
        if (kind === 'string' || kind === 'boxed-string') {
          const invoke = (receiver: Expression) => use(this.stringCall(node, member, scope, receiver))
          return this.chain(member.expression, scope, (receiver) =>
            member.questionDotToken ? this.guard(receiver, this.runtimeCall('undefined', []), invoke) : invoke(receiver))
        }
        if (kind === 'record' || kind === 'array' || kind === 'instance' || kind === 'constructor' || kind === 'keyed-collection') {
          return this.chainMemberCall(node, member, kind, scope, use)
        }
      }
    }
    const next = (receiver: Expression) => {
      const access = (value: Expression) => {
        if (!ts.isCallExpression(node)) return use(this.readMember(node, scope, value))
        const args = this.arguments(node, scope)
        return use(usesDynamicDispatch(this.values.kind(node.expression, true))
          ? this.dynamicOperation('Invoke', [value, this.runtimeCall('undefined', []), ...args]) : call(value, args))
      }
      return node.questionDotToken ? this.guard(receiver, this.runtimeCall('undefined', []), access) : access(receiver)
    }
    return this.chain(node.expression, scope, next)
  }

  private chainMemberCall(
    node: ts.CallExpression, member: ts.PropertyAccessExpression | ts.ElementAccessExpression,
    kind: 'record' | 'array' | 'instance' | 'constructor' | 'keyed-collection', scope: Scope, use: (value: Expression) => Expression,
  ): Expression {
    const invoke = (receiver: Expression): Expression => {
      if (kind === 'array' && ts.isPropertyAccessExpression(member)) {
        return use(this.arrayCall(node, member, scope, receiver))
      }
      if (kind === 'keyed-collection') return use(this.keyedCollectionCall(node, member, scope, receiver))
      if (kind === 'record' && !node.questionDotToken) {
        return use(this.callRecordMember(node, member, scope, receiver))
      }
      let callback: Expression
      let method = false
      if (kind === 'record') {
        const { target } = this.recordField(member, receiver, scope)
        this.runtime.add('recordCall')
        callback = call(name('ts_runtime_bindRecordCall'), [target.object, target.index, { kind: 'boolean', value: true }])
      } else if (kind === 'array') {
        callback = this.readMember(member, scope, receiver)
      } else {
        const bracketKey = this.classBracketKey(member, scope)
        if (bracketKey) {
          callback = call(name('ts_runtime_classCallTarget'), [receiver, bracketKey])
        } else {
          const property = this.classAccess(member, receiver)
          const key = ts.isPropertyAccessExpression(member) ? member.name : member.argumentExpression
          method = this.bindings.isMethod(key)
          callback = method && node.questionDotToken ? call(name('ObjBindMethod'), [
            property.object, { kind: 'string', value: property.property },
          ]) : property
        }
      }
      const apply = (value: Expression) => use(call({ kind: 'group', value }, this.arguments(node, scope)))
      if (node.questionDotToken) return this.guard(callback, this.runtimeCall('undefined', []), apply)
      return method ? use(call(callback, this.arguments(node, scope))) : apply(callback)
    }
    return this.chain(member.expression, scope, (receiver) =>
      member.questionDotToken ? this.guard(receiver, this.runtimeCall('undefined', []), invoke) : invoke(receiver))
  }

  private readMember(
    node: ts.PropertyAccessExpression | ts.ElementAccessExpression, scope: Scope, receiver: Expression,
  ): Expression {
    if (ts.isPropertyAccessExpression(node) && ts.isPrivateIdentifier(node.name)) return this.classAccess(node, receiver)
    const kind = this.values.kind(node.expression, ts.isOptionalChain(node))
    if (kind === 'intl-locale') {
      const key = ts.isPropertyAccessExpression(node) ? node.name.text
        : ts.isStringLiteralLike(node.argumentExpression) ? node.argumentExpression.text : undefined
      const properties = new Map([['language', 'Language'], ['script', 'Script'], ['region', 'Region'], ['baseName', 'BaseName']])
      const property = key && properties.get(key)
      return property ? this.member(receiver, property) : unsupported(node)
    }
    if (kind === 'number') {
      const key = ts.isPropertyAccessExpression(node) ? node.name.text
        : ts.isStringLiteralLike(node.argumentExpression) ? node.argumentExpression.text : undefined
      if (key === 'toString') return this.runtimeCall('numberToStringMethod', [receiver])
    }
    if (kind === 'shared-buffer') {
      if (ts.isPropertyAccessExpression(node) && node.name.text === 'byteLength') return this.member(receiver, 'ByteLength')
      if (ts.isElementAccessExpression(node)) {
        if (this.wellKnownSymbol(node.argumentExpression) === 'toStringTag') {
          return { kind: 'sequence', first: receiver, last: { kind: 'string', value: 'SharedArrayBuffer' } }
        }
        if (ts.isStringLiteralLike(node.argumentExpression) && node.argumentExpression.text === 'byteLength') {
          return this.member(receiver, 'ByteLength')
        }
      }
      return unsupported(node)
    }
    if (usesDynamicProperties(kind)) {
      return this.dynamicOperation('Read', [receiver, this.dynamicKey(node, scope)])
    }
    if (kind === 'error') {
      const key = this.errorMember(node)
      if (!key) return unsupported(node)
      return this.errorOperation('errorProperty', [receiver, key])
    }
    if (kind === 'suppressed-error' && ts.isPropertyAccessExpression(node)) {
      const property = { error: 'Error', suppressed: 'Suppressed', message: 'Message' }[node.name.text]
      return property ? this.member(receiver, property) : unsupported(node.name)
    }
    if (kind === 'regexp') {
      const key = ts.isPropertyAccessExpression(node) ? node.name.text
        : ts.isStringLiteralLike(node.argumentExpression) ? node.argumentExpression.text : undefined
      const property = {
        source: 'Source', flags: 'Flags', lastIndex: 'LastIndex', global: 'Global',
        ignoreCase: 'IgnoreCase', multiline: 'Multiline', dotAll: 'DotAll', sticky: 'Sticky',
        unicode: 'Unicode', unicodeSets: 'UnicodeSets', hasIndices: 'HasIndices',
      }[key ?? '']
      return property ? this.member(receiver, property) : unsupported(node)
    }
    if (kind === 'enum') {
      const index = ts.isPropertyAccessExpression(node)
        ? this.recordKey(node.name) : this.runtimeCall('enumKey', [this.expression(node.argumentExpression, scope)])
      return this.runtimeCall('optionalField', [receiver, index])
    }
    if (kind === 'instance' && this.isArraySubclassSlot(node)) {
      if (this.isArrayLength(node)) return call(name('Float'), [this.member(receiver, 'Length')])
      if (ts.isElementAccessExpression(node)) {
        return this.runtimeCall('arrayGet', [receiver, this.expression(node.argumentExpression, scope)])
      }
    }
    if (kind === 'instance' || kind === 'constructor') {
      const property = ts.isPropertyAccessExpression(node) ? node.name : node.argumentExpression
      if (kind === 'constructor' && (ts.isIdentifier(property) && ts.isPropertyAccessExpression(node) ||
          ts.isStringLiteralLike(property)) && property.text === 'prototype') {
        return this.member(receiver, 'Prototype')
      }
      const key = this.classBracketKey(node, scope)
      return key ? call(name('ts_runtime_classRead'), [receiver, key]) : this.classAccess(node, receiver)
    }
    if (kind === 'record') {
      if (ts.isElementAccessExpression(node) && this.values.kind(node.argumentExpression) === 'symbol') {
        return this.dynamicOperation('Read', [receiver, this.dynamicKey(node, scope)])
      }
      const { target, optional } = this.recordField(node, receiver, scope)
      if (!optional) return target
      this.runtime.add('undefined')
      return this.runtimeCall('optionalField', [target.object, target.index])
    }
    if (kind === 'keyed-collection') {
      const property = ts.isPropertyAccessExpression(node) ? node.name.text
        : ts.isStringLiteralLike(node.argumentExpression) ? node.argumentExpression.text : undefined
      if (property === 'size') return this.member(receiver, 'Size')
      return unsupported(node)
    }
    if (kind === 'array') {
      if (this.isArrayLength(node)) return call(name('Float'), [this.member(receiver, 'Length')])
      if (ts.isElementAccessExpression(node)) {
        if (this.values.kind(node.argumentExpression) !== 'number') {
          return this.dynamicOperation('Read', [receiver, this.dynamicKey(node, scope)])
        }
        return this.runtimeCall('arrayGet', [receiver, this.expression(node.argumentExpression, scope)])
      }
      if (node.name.text === 'raw' && this.values.isTemplateStrings(node.expression)) return this.member(receiver, 'Raw')
      if (this.values.isRegExpMatch(node.expression)) {
        const property = { index: 'MatchIndex', input: 'Input', groups: 'Groups', indices: 'Indices' }[node.name.text]
        if (property) return this.member(receiver, property)
      }
      if (node.name.text === 'groups' && this.values.isRegExpIndices(node.expression)) return this.member(receiver, 'Groups')
    }
    if (kind === 'string' || kind === 'boxed-string') {
      if (ts.isPropertyAccessExpression(node)) {
        if (node.name.text !== 'length') return unsupported(node.name)
        if (kind === 'string') return call(name('Float'), [call(name('StrLen'), [receiver])])
        return this.stringOperation('stringGet', [receiver, { kind: 'string', value: 'length' }])
      }
      const index = node.argumentExpression
      if (this.values.kind(index) === 'number' ||
          ts.isStringLiteralLike(index) && (index.text === 'length' || /^(0|[1-9][0-9]*)$/.test(index.text))) {
        return this.stringOperation('stringGet', [receiver, this.expression(index, scope)])
      }
    }
    return unsupported(node)
  }

  private binary(operator: Operator, left: Expression, right: Expression): Expression {
    switch (operator) {
      case '.': {
        if (left.kind !== 'name' || right.kind === 'string' || right.kind === 'name') {
          return { kind: 'binary', operator, left, right }
        }
        // AHK may defer reading a variable operand until the other operand has run.
        const snapshot = this.bindings.allocate('concatenation')
        return {
          kind: 'sequence', first: { kind: 'assign-value', name: snapshot, value: left },
          last: { kind: 'binary', operator, left: name(snapshot), right },
        }
      }
      case '/': case '%': case '**': {
        this.runtime.add('numberSpecial')
        const operation = { '/': 'Divide', '%': 'Remainder', '**': 'Power' }[operator]
        return call(name('ts_runtime_number' + operation), [left, right])
      }
      case '&': case '|': case '^': case '~': case '<<': case '>>': case '>>>':
        return this.runtimeCall('bitwise', [{ kind: 'string', value: operator }, left, right])
      default: return { kind: 'binary', operator, left, right }
    }
  }

  private member(object: Expression, property: string): MemberValue {
    return { kind: 'member', object, property }
  }

  private classAccess(node: ts.PropertyAccessExpression | ts.ElementAccessExpression, receiver: Expression): MemberValue {
    const key = ts.isPropertyAccessExpression(node) ? node.name : node.argumentExpression
    if (ts.isElementAccessExpression(node) && ts.isIdentifier(key)) return unsupported(key)
    const target = ts.isPrivateIdentifier(key) ? this.privateOperation('Receiver', key, receiver) : receiver
    return this.member(target, this.classMemberName(key))
  }

  private assignmentTarget(node: ts.Identifier, scope: Scope): string {
    const target = this.bindings.identifier(node)
    if (scope.kind === 'local' && this.bindings.isModuleVariable(node)) scope.globals.add(target)
    return target
  }

  private unwrapAssignmentTarget(node: ts.Expression): ts.Expression {
    while (ts.isParenthesizedExpression(node) || ts.isNonNullExpression(node) ||
        ts.isAsExpression(node) || ts.isTypeAssertionExpression(node) || ts.isSatisfiesExpression(node)) {
      node = node.expression
    }
    return node
  }

  private updateValue(node: ts.PrefixUnaryExpression | ts.PostfixUnaryExpression, scope: Scope): Expression {
    const target = this.unwrapAssignmentTarget(node.operand)
    const increment = node.operator === ts.SyntaxKind.PlusPlusToken
    const prefix = ts.isPrefixUnaryExpression(node)
    this.runtime.add('numericUpdate')
    return this.modifyTarget(target, scope, (previous, write) => {
      const numeric = this.bindings.allocate('numeric')
      const next = call(name('ts_runtime_stepNumeric'), [name(numeric), { kind: 'boolean', value: increment }])
      const assign = write(next)
      return {
        kind: 'sequence',
        first: { kind: 'assign-value', name: numeric, value: call(name('ts_runtime_toNumeric'), [previous]) },
        last: prefix ? assign : { kind: 'sequence', first: assign, last: name(numeric) },
      }
    })
  }

  private assignValue(node: ts.BinaryExpression, scope: Scope, compound?: ts.SyntaxKind): Expression {
    const { right } = node
    const left = this.unwrapAssignmentTarget(node.left)
    const value = this.expression(right, scope)
    if (compound === undefined) {
      if (ts.isArrayLiteralExpression(left) || ts.isObjectLiteralExpression(left)) {
        return this.unpackAssignment(left, value, scope)
      }
      return this.writeTarget(left, value, scope)
    }
    const logical = logicalAssignment.get(compound)
    return this.modifyTarget(left, scope, (previous, write) => {
      if (logical) {
        const check = logical === '??=' ? this.isNullish(previous) : this.runtimeCall('truthy', [previous])
        const updated = write(value)
        return {
          kind: 'conditional', test: check,
          yes: logical === '||=' ? previous : updated,
          no: logical === '||=' ? updated : previous,
        }
      }
      const operator = arithmeticOperators.get(compound)
      if (!operator) return unsupported(node.operatorToken)
      return write(this.runtimeCall('arithmetic', [{ kind: 'string', value: operator }, previous, value]))
    })
  }

  private modifyTarget(
    left: ts.Expression, scope: Scope,
    modify: (current: Expression, write: (value: Expression) => Expression) => Expression,
  ): Expression {
    const prepare: Expression[] = []
    const cache = (value: Expression) => {
      const temporary = this.bindings.allocate('assignment')
      prepare.push({ kind: 'assign-value', name: temporary, value })
      return name(temporary)
    }
    let target: Expression
    let update: (value: Expression) => Expression
    const namespace = ts.isPropertyAccessExpression(left) && this.bindings.namespaceMember(left)
    const property = this.runtimeSuperKey(left, scope)
    if (property !== undefined) {
      const key = property.kind === 'string' ? property : cache(property)
      target = this.runtimeSuper(scope, key)
      update = (value) => this.runtimeSuperWrite(scope, key, value)
    } else if (ts.isIdentifier(left) || namespace) {
      const identifier = namespace || left as ts.Identifier
      if (this.bindings.isUnboundAmbient(identifier)) {
        target = this.unboundName(identifier)
        update = (value) => this.unboundName(identifier, [value])
      } else {
        const id = this.assignmentTarget(identifier, scope)
        target = name(id)
        update = (value) => ({ kind: 'assign-value', name: id, value })
      }
    } else if (ts.isPropertyAccessExpression(left) || ts.isElementAccessExpression(left)) {
      const kind = ts.isPropertyAccessExpression(left) && ts.isPrivateIdentifier(left.name)
        ? 'instance' : this.values.kind(left.expression)
      const object = this.expression(left.expression, scope)
      const receiver = object.kind === 'name' && object.text === 'super' ? object : cache(object)
      const errorKey = kind === 'error' && this.errorMember(left)
      if (kind === 'instance' && this.isArraySubclassSlot(left)) {
        if (this.isArrayLength(left)) {
          this.runtime.add('arrayFactory')
          target = call(name('Float'), [this.member(receiver, 'Length')])
          update = (value) => call(name('ts_runtime_setArrayLength'), [receiver, value])
        } else if (ts.isElementAccessExpression(left)) {
          const index = cache(this.expression(left.argumentExpression, scope))
          target = this.runtimeCall('arrayGet', [receiver, index])
          update = (value) => this.runtimeCall('arraySet', [receiver, index, value])
        } else return unsupported(left)
      } else if (kind === 'instance' || kind === 'constructor') {
        const computed = this.classBracketKey(left, scope)
        if (computed) {
          const key = cache(computed)
          target = call(name('ts_runtime_classRead'), [receiver, key])
          update = (value) => call(name('ts_runtime_classWrite'), [receiver, key, value])
        } else {
          const access = this.classAccess(left, receiver)
          const member = ts.isPropertyAccessExpression(left) && ts.isPrivateIdentifier(left.name)
            ? this.member(cache(access.object), access.property) : access
          target = member
          update = (value) => ({ kind: 'member-write', target: member, value })
        }
      } else if (errorKey) {
        target = this.errorOperation('errorProperty', [receiver, errorKey])
        update = (value) => this.errorOperation('errorSet', [receiver, errorKey, value])
      } else if (usesDynamicProperties(kind)) {
        const key = cache(this.dynamicKey(left, scope))
        target = this.dynamicOperation('Read', [receiver, key])
        update = (value) => this.dynamicOperation('Write', [receiver, key, value])
      } else if (kind === 'record') {
        const field = this.recordField(left, receiver, scope)
        const index = field.target.index.kind === 'string' ? field.target.index : cache(field.target.index)
        const slot = { ...field.target, index }
        target = field.optional ? this.runtimeCall('optionalField', [receiver, index]) : slot
        update = (value) => ({ kind: 'indexed-write', target: slot, value })
      } else if (kind === 'array' && this.isArrayLength(left)) {
        this.runtime.add('arrayFactory')
        target = call(name('Float'), [this.member(receiver, 'Length')])
        update = (value) => call(name('ts_runtime_setArrayLength'), [receiver, value])
      } else if (kind === 'array' && ts.isElementAccessExpression(left)) {
        this.values.require(left.argumentExpression, 'number')
        const index = cache(this.expression(left.argumentExpression, scope))
        target = this.runtimeCall('arrayGet', [receiver, index])
        update = (value) => this.runtimeCall('arraySet', [receiver, index, value])
      } else if (kind === 'regexp' && this.isRegExpLastIndex(left)) {
        const member = this.member(receiver, 'LastIndex')
        target = member
        update = (value) => ({ kind: 'member-write', target: member, value })
      } else return unsupported(left)
    } else return unsupported(left)
    const old = this.bindings.allocate('previous')
    const result: Expression = {
      kind: 'sequence', first: { kind: 'assign-value', name: old, value: target },
      last: modify(name(old), update),
    }
    return prepare.reduceRight<Expression>((last, first) => ({ kind: 'sequence', first, last }), result)
  }

  private writeTarget(
    node: ts.Expression, value: Expression, scope: Scope, prepare = (value: Expression) => value,
  ): Expression {
    node = this.unwrapAssignmentTarget(node)
    if (ts.isPropertyAccessExpression(node) || ts.isElementAccessExpression(node)) {
      const field = this.symbolProperty(node)
      if (field) return { kind: 'indexed-write', target: field, value }
    }
    const property = this.runtimeSuperKey(node, scope)
    if (property !== undefined) return this.runtimeSuperWrite(scope, prepare(property), value)
    if (ts.isPropertyAccessExpression(node)) {
      if (ts.isPrivateIdentifier(node.name)) {
        return this.privateOperation('Write', node.name, prepare(this.expression(node.expression, scope)), [value])
      }
      const member = this.bindings.namespaceMember(node)
      if (member) return this.writeTarget(member, value, scope, prepare)
    }
    if (ts.isIdentifier(node)) {
      if (this.bindings.isUnboundAmbient(node)) return this.unboundName(node, [value])
      return { kind: 'assign-value', name: this.assignmentTarget(node, scope), value }
    }
    if (ts.isElementAccessExpression(node) &&
        (this.values.kind(node.expression) === 'array' || this.isArraySubclassSlot(node)) && !this.isArrayLength(node)) {
      return this.runtimeCall('arraySet', [...this.arrayIndex(node, scope).map(prepare), value])
    }
    if (ts.isElementAccessExpression(node) || ts.isPropertyAccessExpression(node)) {
      const kind = this.values.kind(node.expression)
      const object = this.expression(node.expression, scope)
      const receiver = object.kind === 'name' && object.text === 'super' ? object : prepare(object)
      const errorKey = kind === 'error' && this.errorMember(node)
      if (errorKey) return this.errorOperation('errorSet', [receiver, errorKey, value])
      if (usesDynamicProperties(kind)) {
        const key = prepare(this.dynamicKey(node, scope))
        if (receiver.kind !== 'name') return this.dynamicOperation('Write', [receiver, key, value])
        const saved = this.bindings.allocate('member_receiver')
        return {
          kind: 'sequence', first: { kind: 'assign-value', name: saved, value: receiver },
          last: this.dynamicOperation('Write', [name(saved), key, value]),
        }
      }
      if ((kind === 'array' || this.isArraySubclassSlot(node)) && this.isArrayLength(node)) {
        this.runtime.add('arrayFactory')
        return call(name('ts_runtime_setArrayLength'), [receiver, value])
      }
      if (kind === 'instance' || kind === 'constructor') {
        const key = this.classBracketKey(node, scope)
        if (key) return call(name('ts_runtime_classWrite'), [receiver, prepare(key), value])
        return { kind: 'member-write', target: this.classAccess(node, receiver), value }
      }
      if (kind === 'regexp' && this.isRegExpLastIndex(node)) {
        return { kind: 'member-write', target: this.member(receiver, 'LastIndex'), value }
      }
      this.values.require(node.expression, 'record')
      const { target } = this.recordField(node, receiver, scope)
      return { kind: 'indexed-write', target: { ...target, index: prepare(target.index) }, value }
    }
    return unsupported(node)
  }

  private isRegExpLastIndex(node: ts.PropertyAccessExpression | ts.ElementAccessExpression): boolean {
    if (ts.isPropertyAccessExpression(node)) return node.name.text === 'lastIndex'
    return ts.isStringLiteralLike(node.argumentExpression) && node.argumentExpression.text === 'lastIndex'
  }

  private isArrayLength(node: ts.PropertyAccessExpression | ts.ElementAccessExpression): boolean {
    if (ts.isPropertyAccessExpression(node)) return node.name.text === 'length'
    return ts.isStringLiteralLike(node.argumentExpression) && node.argumentExpression.text === 'length'
  }

  private isArraySubclassSlot(node: ts.PropertyAccessExpression | ts.ElementAccessExpression): boolean {
    return (this.isArrayLength(node) || ts.isElementAccessExpression(node) &&
      this.values.kind(node.argumentExpression) === 'number') && this.values.isArraySubclass(node.expression)
  }

  private unpackBinding(
    node: ts.BindingName, value: Expression, scope: Scope,
  ): Statement[] {
    return this.lowerBindingPattern(node, value, scope, (target, value) => {
      return this.initializeBinding(this.bindings.identifier(target), value, scope)
    })
  }

  private lowerBindingPattern(
    node: ts.BindingName, value: Expression, scope: Scope,
    write: (target: ts.Identifier, value: Expression) => Statement,
  ): Statement[] {
    const statements: Statement[] = []
    type Operations = Parameters<typeof unpack>[2]
    const operations = (body: Statement[]): Operations => ({
      ...this.patternOperations(scope),
      cache: (value) => {
        const name = this.bindings.allocate('pattern')
        body.push({ kind: 'declaration', scope: scope.kind, name, value })
        return name
      },
      write: (target, value) => {
        if (!ts.isIdentifier(target)) return unsupported(target)
        body.push(write(target, value))
      },
      effect: (expression) => { body.push({ kind: 'expression', expression }) },
      iterate: (pattern, value, consume) => {
        this.runtime.add('patternIterator')
        const cursor = this.bindings.allocate('pattern_iterator')
        const error = this.bindings.allocate('pattern_error')
        const close = this.member(name(cursor), 'Close')
        const items: Statement[] = []
        consume(name(cursor), operations(items))
        body.push({
          kind: 'declaration', scope: scope.kind, name: cursor,
          value: call(name('ts_runtime_PatternIterator'), [value]), source: sourcePosition(pattern),
        }, {
          kind: 'try', body: items, catch: {
            binding: error, body: [{ kind: 'expression', expression: call(close, [name(error)]) }],
          },
        }, { kind: 'expression', expression: call(close, []) })
      },
    })
    unpack(bindingPattern(node), value, operations(statements))
    return statements
  }

  private unpackAssignment(node: ts.Expression, value: Expression, scope: Scope): Expression {
    return this.patternExpression(assignmentPattern(node), value, scope)
  }

  private suspensionBinding(
    node: ts.BindingName, value: Expression, scope: Scope, blockScoped: boolean,
    then: (resumed: Scope) => Statement[],
  ): Statement[] {
    if (!containsSuspension(node, this.suspensionKind(scope))) {
      const declarations = blockScoped ? this.unpackBinding(node, value, scope) : this.bindVar(node, value, scope)
      return [...declarations, ...then(scope)]
    }
    const declarations: Statement[] = blockScoped ? bindingIdentifiers(node)
      .map((identifier) => this.bindings.identifier(identifier))
      .filter((binding) => !scope.module?.bindings.has(binding) && !scope.sharedBindings?.has(binding))
      .map((name) => ({ kind: 'declaration', scope: scope.kind, name })) : []
    const pattern = bindingPattern(node)
    return [...declarations, ...this.suspensionExpression(scope, (phase) =>
      this.patternExpression(pattern, value, phase, (target, value, scope) => {
        if (!ts.isIdentifier(target)) return unsupported(target)
        return { kind: 'assign-value', name: this.assignmentTarget(target, scope), value }
      }), (result, resumed) => [this.expressionEffect(node, result, resumed), ...then(resumed)])]
  }

  private patternExpression(
    pattern: Pattern, value: Expression, scope: Scope,
    write: (
      target: PatternTarget, value: Expression, scope: Scope, prepare: (part: Expression) => Expression,
    ) => Expression = (target, value, scope, prepare) => this.writeTarget(target, value, scope, prepare),
  ): Expression {
    const assignments: Expression[] = []
    type Operations = Parameters<typeof unpack>[2]
    const operations = (body: Expression[], targetScope: Scope): Operations => {
      const cache = (value: Expression) => {
        const name = this.bindings.allocate('pattern')
        body.push({ kind: 'assign-value', name, value })
        return name
      }
      return {
        ...this.patternOperations(targetScope), cache,
        write: (target, value) => {
          const assignment = write(target, value, targetScope, (part) => name(cache(part)))
          body.push(assignment)
        },
        effect: (value) => { body.push(value) },
        iterate: (pattern, value, consume) => {
          const cursor = this.bindings.allocate('pattern_iterator')
          const effects: Expression[] = []
          const sites = targetScope.suspensionSites
          this.runtime.add('patternIterator')
          if (sites) {
            consume(name(cursor), operations(effects, targetScope))
            const placeholder = name('')
            sites.set(placeholder, {
              kind: 'iterator', source: sourcePosition(pattern), cursor, operand: value,
              body: effects.reduceRight<Expression>((last, first) => ({ kind: 'sequence', first, last }),
                { kind: 'boolean', value: false }),
            })
            body.push(placeholder)
            return
          }
          const closure = this.bindings.allocate('unpack')
          const inner: Scope = {
            kind: 'local', globals: new Set(), callbacks: [],
            ...(targetScope.receiver && { receiver: targetScope.receiver }),
            ...(targetScope.superHome && { superHome: targetScope.superHome }),
          }
          consume(name(cursor), operations(effects, inner))
          targetScope.callbacks.push({
            kind: 'function', name: closure, parameters: [{ name: cursor }], globals: [...inner.globals],
            body: [...inner.callbacks, ...effects.map((expression) => this.expressionEffect(pattern, expression, inner))],
          })
          body.push(call(name('ts_runtime_unpackIterable'), [value, { kind: 'bind', name: closure }]))
        },
      }
    }
    const use = operations(assignments, scope)
    const result = name(use.cache(value))
    unpack(pattern, result, use)
    return assignments.reduceRight<Expression>((last, first) => ({ kind: 'sequence', first, last }), result)
  }

  private patternOperations(scope: Scope) {
    return {
      runtime: (helper: RuntimeFunction, args: Expression[]) => this.runtimeCall(helper, args),
      key: (node: ts.PropertyName) => this.propertyKey(node, scope),
      withDefault: (value: Expression, initializer: ts.Expression): Expression => {
        const cached = this.bindings.allocate('default')
        return {
          kind: 'sequence', first: { kind: 'assign-value', name: cached, value },
          last: {
            kind: 'conditional', test: this.binary('==', name(cached), this.runtimeCall('undefined', [])),
            yes: this.expression(initializer, scope), no: name(cached),
          },
        }
      },
    }
  }

  private callTargetSyntax(node: ts.Expression): ts.Expression {
    let target = node
    while (ts.isParenthesizedExpression(target) || ts.isNonNullExpression(target)) target = target.expression
    return ts.isOptionalChain(target) ? node : target
  }

  private call(node: ts.CallExpression, scope: Scope): Expression {
    const calleeNode = this.callTargetSyntax(node.expression)
    if (calleeNode.kind === ts.SyntaxKind.SuperKeyword && scope.runSuper) {
      return scope.runSuper(this.arguments(node, scope))
    }
    if (calleeNode.kind === ts.SyntaxKind.ImportKeyword) {
      const targets = this.dynamicImports.get(node)
      const [specifier, options] = node.arguments
      if (!targets || !specifier) return unsupported(node)
      if (this.projectImports.has(node)) {
        const lookup = this.projectImportLookup(node.getSourceFile(), targets)
        const source = call(name('ts_runtime_normalizeImportSpecifier'), [this.expression(specifier, scope)])
        return this.runtimeCall('importProject', [
          source, options ? this.expression(options, scope) : this.runtimeCall('undefined', []), name(lookup),
        ])
      }
      const namespaces = targets.map((target) => {
        const symbol = this.bindings.moduleSymbol(target.file)
        if (!symbol) return unsupported(specifier)
        const entry: Expression[] = [{ kind: 'number', value: target.index }, name(this.namespaceAccessor(symbol))]
        return entry
      })
      const hasJson = targets.some(({ file }) => file.fileName.endsWith('.json'))
      if (!options && !hasJson && ts.isStringLiteralLike(specifier)) {
        return call(name('ts_runtime_importModule'), namespaces[0]!)
      }
      const source = this.expression(specifier, scope)
      const entries = targets.map((target, index): Expression => ({
        kind: 'array', elements: [
          { kind: 'string', value: target.specifier }, ...namespaces[index]!,
          { kind: 'boolean', value: target.file.fileName.endsWith('.json') },
        ],
      }))
      if (!options && !hasJson) return call(name('ts_runtime_importSpecifier'), [source, ...entries])
      const attributes = options ? this.expression(options, scope) : this.runtimeCall('undefined', [])
      // AHK may defer reading a variable argument until the remaining arguments have been evaluated.
      if (options && source.kind === 'name') {
        const saved = this.bindings.allocate('import_specifier')
        return {
          kind: 'sequence', first: { kind: 'assign-value', name: saved, value: source },
          last: this.runtimeCall('importAttributes', [name(saved), attributes, ...entries]),
        }
      }
      return this.runtimeCall('importAttributes', [source, attributes, ...entries])
    }
    if (node.questionDotToken) return unsupported(node)
    const errorClass = this.errorClass(calleeNode)
    if (errorClass) return this.errorOperation('createError', [errorClass, ...this.arguments(node, scope)])
    if (scope.superHome && (ts.isPropertyAccessExpression(calleeNode) || ts.isElementAccessExpression(calleeNode)) &&
        calleeNode.expression.kind === ts.SyntaxKind.SuperKeyword) {
      return call({ kind: 'group', value: this.expression(calleeNode, scope) }, this.arguments(node, scope))
    }
    let identifier: ts.Identifier | undefined
    if (ts.isPropertyAccessExpression(calleeNode)) {
      const member = calleeNode
      const intl = this.intlConstructor(member)
      if (intl === 'NumberFormat' || intl === 'DateTimeFormat' || intl === 'Collator') {
        this.runtime.add(intlConstructors[intl])
        return call(name('ts_runtime_Intl' + intl), this.arguments(node, scope))
      }
      if (member.name.text === 'supportedValuesOf' && ts.isIdentifier(member.expression) &&
          this.bindings.isStandard(member.expression, 'Intl')) {
        return this.runtimeCall('intlSupportedValues', this.arguments(node, scope))
      }
      if (member.name.text === 'supportedLocalesOf') {
        const constructor = this.intlConstructor(member.expression)
        if (constructor && constructor !== 'Locale') {
          this.runtime.add(intlConstructors[constructor])
          return call(name('ts_runtime_intl' + constructor + 'SupportedLocales'), this.arguments(node, scope))
        }
      }
      if (ts.isIdentifier(member.expression) && this.bindings.isStandard(member.expression, 'Date')) {
        const helper = new Map([
          ['UTC', 'ts_runtime_dateUTC'], ['now', 'ts_runtime_dateNow'], ['parse', 'ts_runtime_dateParse'],
        ]).get(member.name.text)
        if (!helper) return unsupported(member.name)
        this.runtime.add('date')
        return call(name(helper), this.arguments(node, scope))
      }
      if (ts.isIdentifier(member.expression) && this.bindings.isStandard(member.expression, 'Math')) {
        if (!mathMethods.has(member.name.text)) return unsupported(member.name)
        return this.runtimeCall('math', [{ kind: 'string', value: member.name.text }, ...this.arguments(node, scope)])
      }
      if (ts.isIdentifier(member.expression) && this.bindings.isStandard(member.expression, 'Symbol')) {
        const key = member.name.text
        if (key === 'for' || key === 'keyFor') {
          return this.runtimeCall('symbolRegistry', [{ kind: 'string', value: key }, ...this.arguments(node, scope)])
        }
      }
      if (ts.isIdentifier(member.expression) && this.bindings.isStandard(member.expression, 'Number')) {
        if (member.name.text !== 'isNaN' && member.name.text !== 'isFinite') return unsupported(member.name)
        this.runtime.add('numberSpecial')
        const predicate = member.name.text === 'isNaN' ? 'IsNaN' : 'IsFinite'
        return call(name('ts_runtime_number' + predicate), this.arguments(node, scope))
      }
      if (ts.isIdentifier(member.expression) && this.bindings.isStandard(member.expression, 'Object')) {
        if (member.name.text === 'is') return this.runtimeCall('sameValue', this.arguments(node, scope))
        if (['keys', 'values', 'entries'].includes(member.name.text)) {
          this.runtime.add('recordKeys')
          return this.runtimeCall('objectEnumerable', [...this.arguments(node, scope), {
            kind: 'string', value: member.name.text,
          }])
        }
        const operation = new Map([
          ['create', 'objectCreate'], ['getPrototypeOf', 'objectGetPrototype'],
          ['setPrototypeOf', 'objectSetPrototype'], ['hasOwn', 'objectHasOwn'],
        ]).get(member.name.text)
        const descriptorOperation = member.name.text === 'create' && node.arguments.length === 2
          ? 'objectCreateWithDescriptors' : new Map([
            ['defineProperty', 'objectDefineProperty'], ['defineProperties', 'objectDefineProperties'],
            ['getOwnPropertyDescriptor', 'objectGetOwnPropertyDescriptor'],
          ]).get(member.name.text)
        if (descriptorOperation) {
          this.runtime.add('propertyDescriptors')
          return call(name('ts_runtime_' + descriptorOperation), this.arguments(node, scope))
        }
        if (operation) {
          this.runtime.add('objectPrototype')
          return call(name('ts_runtime_' + operation), this.arguments(node, scope))
        }
      }
      if (ts.isIdentifier(member.expression) && this.bindings.isStandard(member.expression, 'Array')) {
        if (member.name.text === 'from') return this.runtimeCall('arrayFrom', this.arguments(node, scope))
        if (member.name.text === 'isArray' && node.arguments.length === 1) {
          return this.binary('is', this.expression(node.arguments[0]!, scope), name('Array'))
        }
      }
      if (ts.isIdentifier(member.expression) && this.bindings.isStandard(member.expression, 'Promise')) {
        if (member.name.text === 'all' || member.name.text === 'allSettled') {
          this.runtime.add('promiseMethods')
          const helper = member.name.text === 'all' ? 'ts_runtime_promiseAll' : 'ts_runtime_promiseAllSettled'
          return call(name(helper), this.arguments(node, scope))
        }
        if (member.name.text !== 'resolve' && member.name.text !== 'reject') return unsupported(member)
        this.runtime.add('async')
        return call(name(member.name.text === 'resolve' ? 'ts_runtime_promiseResolve' : 'ts_runtime_promiseReject'),
          this.arguments(node, scope))
      }
      identifier = this.bindings.namespaceMember(calleeNode)
      if (!identifier) {
        const member = calleeNode
        const receiver = ts.isPrivateIdentifier(member.name) ? 'instance' : this.values.kind(member.expression)
        const methods = intlMethods.get(receiver)
        if (methods) {
          const method = methods.get(member.name.text)
          if (!method) return unsupported(member)
          return call(this.member(this.expression(member.expression, scope), method), this.arguments(node, scope))
        }
        if (receiver === 'date') return this.dateCall(node, member.name.text, member.expression, scope)
        if (receiver === 'shared-buffer' && member.name.text === 'slice') {
          return call(this.member(this.expression(member.expression, scope), 'Slice'), this.arguments(node, scope))
        }
        if (usesDynamicDispatch(receiver)) {
          return this.callDynamicMember(member, this.arguments(node, scope), this.expression(member.expression, scope), scope)
        }
        if (receiver === 'promise') {
          this.runtime.add('async')
          const promise = this.expression(member.expression, scope)
          const args = this.arguments(node, scope)
          if (member.name.text === 'then') return call(name('ts_runtime_promiseThen'), [promise, ...args])
          if (member.name.text === 'catch') {
            return call(name('ts_runtime_promiseThen'), [promise, { kind: 'boolean', value: false }, ...args])
          }
          if (member.name.text === 'finally') {
            this.runtime.add('promiseMethods')
            return call(name('ts_runtime_promiseFinally'), [promise, ...args])
          }
          return unsupported(member.name)
        }
        if (receiver === 'iterator' || receiver === 'async-iterator') {
          const method = { next: 'Next', return: 'Close', throw: 'Raise' }[member.name.text]
          if (!method) return unsupported(member.name)
          return call(this.member(this.expression(member.expression, scope), method), this.arguments(node, scope))
        }
        if (receiver === 'regexp') {
          const method = { exec: 'Exec', test: 'Test' }[member.name.text]
          if (!method) return unsupported(member.name)
          return call(this.member(this.expression(member.expression, scope), method), this.arguments(node, scope))
        }
        if (receiver === 'instance' || receiver === 'constructor') {
          const callee = this.classAccess(member, this.expression(member.expression, scope))
          return call(this.bindings.isMethod(member.name) ? callee : { kind: 'group', value: callee }, this.arguments(node, scope))
        }
        if (receiver === 'callable' && ts.isIdentifier(member.name) && this.bindings.isStandard(member.name, 'call')) {
          return this.runtimeCall('callWithReceiver', [
            this.expression(member.expression, scope), ...this.arguments(node, scope),
          ])
        }
        if (receiver === 'callable' && member.name.text === 'toString') {
          return this.callDynamicMember(member, this.arguments(node, scope), this.expression(member.expression, scope), scope)
        }
        if (receiver === 'record') return this.callRecordMember(node, member, scope)
        if (receiver === 'error' && member.name.text === 'toString') {
          return this.errorOperation('errorString', [this.expression(member.expression, scope), ...this.arguments(node, scope)])
        }
        if (receiver === 'keyed-collection') {
          return this.keyedCollectionCall(node, member, scope, this.expression(member.expression, scope))
        }
        if (receiver === 'string' || receiver === 'boxed-string') {
          return this.stringCall(node, member, scope, this.expression(member.expression, scope))
        }
        if (receiver === 'number' || receiver === 'boolean' || receiver === 'bigint') {
          return this.primitiveCall(node, member, scope, receiver)
        }
        return this.arrayCall(node, member, scope)
      }
      if (calleeNode.questionDotToken) return unsupported(calleeNode)
    } else if (ts.isElementAccessExpression(calleeNode)) {
      const member = calleeNode
      const kind = this.values.kind(member.expression)
      if (kind === 'callable' && ts.isStringLiteralLike(member.argumentExpression) &&
          member.argumentExpression.text === 'toString') {
        return this.callDynamicMember(member, this.arguments(node, scope), this.expression(member.expression, scope), scope)
      }
      if (kind === 'date' && ts.isStringLiteralLike(member.argumentExpression)) {
        return this.dateCall(node, member.argumentExpression.text, member.expression, scope)
      }
      if (usesDynamicDispatch(kind)) {
        return this.callDynamicMember(member, this.arguments(node, scope), this.expression(member.expression, scope), scope)
      }
      if (kind === 'keyed-collection') {
        return this.keyedCollectionCall(node, member, scope, this.expression(member.expression, scope))
      }
      if (kind === 'string' || kind === 'boxed-string') {
        return this.stringCall(node, member, scope, this.expression(member.expression, scope))
      }
      if (kind === 'number' || kind === 'boolean' || kind === 'bigint') {
        return this.primitiveCall(node, member, scope, kind)
      }
      if (kind === 'array' && this.wellKnownSymbol(member.argumentExpression) === 'iterator') {
        this.runtime.add('iterator')
        return call(name('ts_runtime_ArrayIterator'), [this.expression(member.expression, scope)])
      }
      if (kind === 'record') return this.callRecordMember(node, member, scope)
      if (kind === 'instance' || kind === 'constructor') {
        const receiver = this.expression(member.expression, scope)
        const key = this.classBracketKey(member, scope)
        const callee = key ? call(name('ts_runtime_classCallTarget'), [receiver, key]) : this.classAccess(member, receiver)
        const direct = !key && this.bindings.isMethod(member.argumentExpression)
        return call(direct ? callee : { kind: 'group', value: callee }, this.arguments(node, scope))
      }
    } else if (ts.isIdentifier(calleeNode)) {
      identifier = calleeNode
    }
    if (identifier && this.bindings.isStandard(identifier, 'Number')) {
      this.runtime.add('arithmetic')
      return call(name('ts_runtime_numberConvert'), this.arguments(node, scope))
    }
    if (identifier && this.bindings.isStandard(identifier, 'String')) {
      this.runtime.add('stringCoerce')
      return call(name('ts_runtime_stringConvert'), this.arguments(node, scope))
    }
    if (identifier && this.bindings.isStandard(identifier, 'Object')) {
      return this.runtimeCall('objectConvert', this.arguments(node, scope))
    }
    if (identifier && this.bindings.isStandard(identifier, 'Array')) {
      this.runtime.add('arrayFactory')
      return call(name('ts_runtime_arrayCreate'), this.arguments(node, scope))
    }
    if (identifier && this.bindings.isStandard(identifier, 'Symbol')) {
      return this.runtimeCall('symbol', this.arguments(node, scope))
    }
    const builtin = identifier && this.bindings.native(identifier)
    const native = builtin?.kind === 'function' ? builtin.name : undefined
    const target = native ?? (identifier && this.bindings.libraryFunction(identifier))
    const callee = target ? name(target) : identifier ? this.reference(identifier, false) : this.expression(calleeNode, scope)
    if (!native && usesDynamicDispatch(this.values.kind(calleeNode))) {
      const callback = this.bindings.allocate('callback')
      return {
        kind: 'sequence', first: { kind: 'assign-value', name: callback, value: callee },
        last: this.dynamicOperation('Invoke', [name(callback), this.runtimeCall('undefined', []), ...this.arguments(node, scope)]),
      }
    }
    if (!native) this.values.require(calleeNode, 'callable')
    const result = call(callee, this.arguments(node, scope, native))
    return native && this.values.kind(node) === 'number' ? call(name('Float'), [result]) : result
  }

  private dynamicOperation(operation: 'Read' | 'Write' | 'Has' | 'Invoke', args: readonly Expression[]): Expression {
    this.runtime.add('dynamicDispatch')
    return call(name('ts_runtime_dynamic' + operation), args)
  }

  private dynamicKey(
    member: ts.PropertyAccessExpression | ts.ElementAccessExpression, scope: Scope,
  ): Expression {
    return ts.isPropertyAccessExpression(member) ? this.recordKey(member.name)
      : this.runtimeCall('propertyKey', [this.expression(member.argumentExpression, scope)])
  }

  private callDynamicMember(
    member: ts.PropertyAccessExpression | ts.ElementAccessExpression, args: readonly Expression[],
    object: Expression, scope: Scope, use: (value: Expression) => Expression = (value) => value,
    optional = false,
  ): Expression {
    const receiver = this.bindings.allocate('member_receiver')
    const callback = this.dynamicOperation('Read', [name(receiver), this.dynamicKey(member, scope)])
    const invoke = (value: Expression) => use(this.dynamicOperation('Invoke', [value, name(receiver), ...args]))
    return {
      kind: 'sequence', first: { kind: 'assign-value', name: receiver, value: object },
      last: optional ? this.guard(callback, this.runtimeCall('undefined', []), invoke) : invoke(callback),
    }
  }

  private stringOperation(operation: 'stringGet' | 'stringMethod', args: readonly Expression[]): Expression {
    this.runtime.add('stringOperations')
    return call(name('ts_runtime_' + operation), args)
  }

  private primitiveCall(
    node: ts.CallExpression, member: ts.PropertyAccessExpression | ts.ElementAccessExpression, scope: Scope,
    kind: 'number' | 'boolean' | 'bigint',
  ): Expression {
    const key = ts.isPropertyAccessExpression(member) ? member.name.text
      : ts.isStringLiteralLike(member.argumentExpression) ? member.argumentExpression.text : undefined
    const receiver = this.expression(member.expression, scope)
    if (!node.arguments.length && key === 'toString') return this.runtimeCall('toString', [receiver])
    if (!node.arguments.length && key === 'valueOf') return receiver
    if (kind !== 'boolean' && key === 'toLocaleString') {
      this.runtime.add('intlNumberFormat')
      const args = this.arguments(node, scope)
      if (receiver.kind !== 'name' || !args.length) return call(name('ts_runtime_intlNumericString'), [receiver, ...args])
      const saved = this.bindings.allocate('locale_number')
      return {
        kind: 'sequence', first: { kind: 'assign-value', name: saved, value: receiver },
        last: call(name('ts_runtime_intlNumericString'), [name(saved), ...args]),
      }
    }
    if (key === 'hasOwnProperty') {
      return this.runtimeCall('primitiveOwn', [receiver, ...this.arguments(node, scope)])
    }
    if (kind === 'number' && (key === 'toExponential' || key === 'toFixed')) {
      const args = this.arguments(node, scope)
      const method = { kind: 'string', value: key } as const
      if (receiver.kind === 'name' && args.length) {
        const saved = this.bindings.allocate('number_receiver')
        return {
          kind: 'sequence', first: { kind: 'assign-value', name: saved, value: receiver },
          last: this.runtimeCall('numberFormat', [method, name(saved), ...args]),
        }
      }
      return this.runtimeCall('numberFormat', [method, receiver, ...args])
    }
    return unsupported(member)
  }

  private stringCall(
    node: ts.CallExpression, member: ts.PropertyAccessExpression | ts.ElementAccessExpression,
    scope: Scope, receiver: Expression,
  ): Expression {
    const key = ts.isPropertyAccessExpression(member) ? member.name : member.argumentExpression
    if ((!ts.isIdentifier(key) || !ts.isPropertyAccessExpression(member)) &&
        !ts.isStringLiteralLike(key)) return unsupported(key)
    if (key.text === 'toUpperCase' || key.text === 'toLowerCase') {
      return this.runtimeCall('unicodeCase', [
        receiver, { kind: 'boolean', value: key.text === 'toUpperCase' }, ...this.arguments(node, scope),
      ])
    }
    const localizedCase = key.text === 'toLocaleLowerCase' || key.text === 'toLocaleUpperCase'
    const compare = key.text === 'localeCompare'
    if (localizedCase) this.runtime.add('intlCase')
    if (compare) this.runtime.add('intlCollator')
    const regexpMatch = key.text === 'match'
    if (regexpMatch) {
      const pattern = node.arguments[0]
      if (!pattern || ts.isSpreadElement(pattern) || this.values.kind(pattern) !== 'regexp') return unsupported(node)
    } else if (!localizedCase && !compare && !stringMethods.has(key.text)) return unsupported(key)
    const args = this.arguments(node, scope)
    const invoke = (value: Expression) => {
      if (regexpMatch) return this.runtimeCall('regexpMatch', [value, ...args])
      if (localizedCase) return call(name('ts_runtime_intlCase'), [
        { kind: 'boolean', value: key.text === 'toLocaleUpperCase' }, value, ...args,
      ])
      if (compare) return call(name('ts_runtime_intlCompare'), [value, ...args])
      return this.stringOperation('stringMethod', [{ kind: 'string', value: key.text }, value, ...args])
    }
    if (receiver.kind === 'name' && args.length > 0) {
      const saved = this.bindings.allocate('string_receiver')
      return {
        kind: 'sequence', first: { kind: 'assign-value', name: saved, value: receiver },
        last: invoke(name(saved)),
      }
    }
    return invoke(receiver)
  }

  private callRecordMember(
    node: ts.CallExpression, member: ts.PropertyAccessExpression | ts.ElementAccessExpression, scope: Scope,
    receiver = this.expression(member.expression, scope),
  ): Expression {
    if (ts.isElementAccessExpression(member) && this.values.kind(member.argumentExpression) === 'symbol') {
      return this.callDynamicMember(member, this.arguments(node, scope), receiver, scope)
    }
    const { target } = this.recordField(member, receiver, scope)
    if (scope.suspensionSites) {
      this.runtime.add('recordCall')
      const method = call(name('ts_runtime_bindRecordCall'), [target.object, target.index])
      return call({ kind: 'group', value: method }, this.arguments(node, scope))
    }
    return this.runtimeCall('recordCall', [target.object, target.index, ...this.arguments(node, scope)])
  }

  private keyedCollectionCall(
    node: ts.CallExpression, member: ts.PropertyAccessExpression | ts.ElementAccessExpression,
    scope: Scope, receiver: Expression,
  ): Expression {
    const methods = {
      get: 'Get', set: 'Set', add: 'Add', has: 'Has', delete: 'Delete', clear: 'Clear',
      keys: 'Keys', values: 'Values', entries: 'Entries', forEach: 'ForEach',
    } as const
    const key = ts.isPropertyAccessExpression(member) ? member.name.text
      : ts.isStringLiteralLike(member.argumentExpression) ? member.argumentExpression.text : undefined
    const method = key && Object.hasOwn(methods, key) ? methods[key as keyof typeof methods]
      : ts.isElementAccessExpression(member) && this.wellKnownSymbol(member.argumentExpression) === 'iterator'
        ? 'ts_runtime_symbol_iterator' : undefined
    if (!method) return unsupported(member)
    this.runtime.add('keyedCollections')
    return call(this.member(receiver, method), this.arguments(node, scope))
  }

  private arguments(node: ts.CallExpression | ts.NewExpression, scope: Scope, native?: string): Expression[] {
    const args = node.arguments ?? []
    const spread = args.find(ts.isSpreadElement)
    if (spread) {
      if (native) return unsupported(spread)
      return [{ kind: 'spread', value: this.arrayElements(args, scope) }]
    }
    return args.map((argument, index) => {
      const value = this.expression(argument, scope)
      return native && integerParameter(native, index) && this.values.kind(argument) === 'number'
        ? call(name('Integer'), [value]) : value
    })
  }

  private intlConstructor(node: ts.Expression): keyof typeof intlConstructors | undefined {
    if (!ts.isPropertyAccessExpression(node) || !ts.isIdentifier(node.expression) ||
        !this.bindings.isStandard(node.expression, 'Intl')) return
    if (Object.hasOwn(intlConstructors, node.name.text)) return node.name.text as keyof typeof intlConstructors
  }

  private arrayElements(nodes: readonly ts.Expression[], scope: Scope): Expression {
    const hasSpread = nodes.some(ts.isSpreadElement)
    const holes: Expression[] = []
    const parts = nodes.map((element, index): Expression => {
      if (ts.isOmittedExpression(element)) {
        const value = this.runtimeCall('undefined', [])
        if (hasSpread) return this.runtimeCall('arrayWithHoles', [
          { kind: 'array', elements: [value] }, { kind: 'number', value: 0 },
        ])
        holes.push({ kind: 'number', value: index })
        return value
      }
      if (ts.isSpreadElement(element)) {
        const kind = this.values.kind(element.expression)
        if (kind === 'array') return this.runtimeCall('arraySnapshot', [this.expression(element.expression, scope)])
        if (usesDynamicDispatch(kind) || kind === 'string' || kind === 'iterator' || this.values.isIterable(element.expression)) {
          this.runtime.add('iterator')
          return call(name('ts_runtime_iterableToArray'), [this.expression(element.expression, scope)])
        }
        return unsupported(element.expression)
      }
      const value = this.expression(element, scope)
      return hasSpread ? { kind: 'array', elements: [value] } : value
    })
    if (hasSpread) return this.runtimeCall('arrayConcat', parts)
    const array: Expression = { kind: 'array', elements: parts }
    return holes.length ? this.runtimeCall('arrayWithHoles', [array, ...holes]) : array
  }

  private reference(node: ts.Identifier, preserveSource = true): Expression {
    if (this.bindings.isUndefined(node)) return this.runtimeCall('undefined', [])
    if (this.bindings.isStandard(node, 'NaN')) return this.numberConstant('nan')
    if (this.bindings.isStandard(node, 'Infinity')) return this.numberConstant('positiveInfinity')
    const native = this.bindings.native(node)
    if (native?.kind === 'value') {
      const value = name(native.name)
      return this.values.kind(node) === 'number' ? call(name('Float'), [value]) : value
    }
    if (native || this.bindings.libraryFunction(node)) return fail(node, 'Use native functions in direct calls.')
    if (this.bindings.isUnboundAmbient(node)) return this.unboundName(node)
    const symbol = this.bindings.symbol(node)
    const member = symbol.valueDeclaration
    if (member && ts.isSourceFile(member) && this.moduleFiles.has(member)) return this.namespaceValue(symbol)
    if (member && ts.isEnumMember(member)) {
      const constant = this.bindings.enumConstant(member)
      if (constant !== undefined) return this.literalValue(constant, member)
      return this.runtimeCall('optionalField', [
        name(this.bindings.identifier(member.parent.name)), this.recordKey(member.name),
      ])
    }
    return this.callableReference(symbol, this.bindings.identifier(node), preserveSource)
  }

  private callableReference(symbol: ts.Symbol, label: string, preserveSource = true): Expression {
    const declaration = symbol.declarations?.find((node): node is ts.FunctionDeclaration | ts.FunctionExpression =>
      (ts.isFunctionDeclaration(node) || ts.isFunctionExpression(node)) && !!node.body)
    let value = name(label)
    if (declaration && needsReceiver(declaration)) {
      this.runtime.add('receiverFunction')
      value = call(name('ts_runtime_registerReceiver'), [value, name(this.receiverBody(declaration))])
    }
    return declaration && preserveSource ? this.withFunctionSource(value, declaration) : value
  }

  private withFunctionSource(value: Expression, declaration: ts.FunctionLikeDeclaration): Expression {
    const file = declaration.getSourceFile()
    const lastExport = ts.getModifiers(declaration)?.filter(modifier =>
      modifier.kind === ts.SyntaxKind.ExportKeyword || modifier.kind === ts.SyntaxKind.DefaultKeyword).at(-1)
    let start = declaration.getStart(file)
    if (lastExport) {
      const scanner = ts.createScanner(ts.ScriptTarget.Latest, true, ts.LanguageVariant.Standard, file.text)
      scanner.setTextPos(lastExport.end)
      scanner.scan()
      start = scanner.getTokenStart()
    }
    const source = file.text.slice(start, declaration.end)
    if (/[\u0000\p{Surrogate}]/u.test(source)) return value
    const sourceText: Expression = source.length <= 2048 ? { kind: 'string', value: source } : {
      kind: 'array', elements: source.match(/[\s\S]{1,2048}/gu)!.map(value => ({ kind: 'string', value })),
    }
    return this.runtimeCall('functionSource', [value, sourceText])
  }

  private unboundName(node: ts.Identifier, values: readonly Expression[] = []): Expression {
    return this.runtimeCall('unboundName', [{ kind: 'string', value: node.text }, ...values])
  }

  private numberConstant(kind: 'nan' | 'positiveInfinity' | 'negativeInfinity' | 'negativeZero'): Expression {
    this.runtime.add('numberSpecial')
    return call(name('ts_runtime_numberConstant'), [{ kind: 'string', value: kind }])
  }

  private namespaceValue(symbol: ts.Symbol): Expression {
    return call(name(this.namespaceAccessor(symbol)), [])
  }

  private projectImportLookup(
    importer: ts.SourceFile, targets: readonly { specifier: string; file: ts.SourceFile; index: number }[],
  ): string {
    const known = this.projectLookups.get(importer)
    if (known) return known
    const accessor = this.bindings.allocate('project_imports')
    const table = this.bindings.allocate('import_targets')
    const tableName = name(table)
    const rules = this.member(tableName, 'AliasPatterns')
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
      if (!module) return fail(file, 'Module namespace could not be resolved.')
      return { kind: 'array', elements: [
        specifier, { kind: 'number', value: index }, name(this.namespaceAccessor(module)),
        { kind: 'boolean', value: file.fileName.endsWith('.json') },
      ] }
    }
    const found = new Set(targets.map(({ specifier }) => specifier))
    for (const alias of this.projectAliases.exact) {
      if (!found.has(alias)) setTarget(string(alias), falseValue)
    }
    for (const { specifier, file, index } of targets) {
      const key = string(specifier)
      setTarget(key, targetValue(key, file, index))
    }
    entries.push({ kind: 'member-assignment', target: rules, value: { kind: 'array', elements: [] } })
    for (const { prefix, suffix, file } of this.projectAliases.wildcards) {
      const value = file ? targetValue(string(prefix + '*' + suffix), file, this.moduleIndices.get(file)!) : falseValue
      entries.push({ kind: 'expression', expression: call(this.member(rules, 'Push'), [{
        kind: 'array', elements: [string(prefix), string(suffix), value],
      }]) })
    }
    this.namespaceFunctions.push({
      kind: 'function', name: accessor, parameters: [], globals: [], body: [
        { kind: 'declaration', scope: 'static', name: table },
        { kind: 'if', test: { kind: 'unary', operator: '!', operand: call(name('IsSet'), [name(table)]) }, then: entries },
        { kind: 'return', value: name(table) },
      ],
    })
    this.projectLookups.set(importer, accessor)
    return accessor
  }

  private namespaceAccessor(symbol: ts.Symbol): string {
    const existing = this.namespaceAccessors.get(symbol)
    if (existing) return existing
    this.runtime.add('recordMap')
    this.runtime.add('moduleNamespace')
    const accessor = this.bindings.allocate('module_namespace')
    this.namespaceAccessors.set(symbol, accessor)
    const arguments_: Expression[] = [{ kind: 'string', value: accessor }]
    for (const [key, target] of this.bindings.namespaceExports(symbol)) {
      const getter = this.bindings.allocate('module_export')
      const source = target.valueDeclaration
      const value = source && ts.isSourceFile(source) && this.moduleFiles.has(source)
        ? this.namespaceValue(target) : this.callableReference(target, this.bindings.exportedValue(target))
      this.namespaceFunctions.push({
        kind: 'function', name: getter, parameters: [], globals: [], body: [{ kind: 'return', value }],
      })
      arguments_.push({ kind: 'string', value: key }, name(getter))
    }
    this.namespaceFunctions.push({
      kind: 'function', name: accessor, parameters: [], globals: [],
      body: [{ kind: 'return', value: call(name('ts_runtime_getModuleNamespace'), arguments_) }],
    })
    return accessor
  }

  private arrayIndex(node: ts.ElementAccessExpression, scope: Scope): [Expression, Expression] {
    if (node.questionDotToken) return unsupported(node)
    if (!this.values.isArraySubclass(node.expression)) this.values.require(node.expression, 'array')
    this.values.require(node.argumentExpression, 'number')
    return [this.expression(node.expression, scope), this.expression(node.argumentExpression, scope)]
  }

  private arrayCall(node: ts.CallExpression, member: ts.PropertyAccessExpression, scope: Scope, object?: Expression): Expression {
    const method = member.name.text
    if (!object) this.values.require(member.expression, 'array')
    const receiver = object ?? this.expression(member.expression, scope)
    if (method === 'values' || method === 'keys' || method === 'entries') {
      this.runtime.add('iterator')
      return call(name('ts_runtime_ArrayIterator'), [receiver, { kind: 'string', value: method }])
    }
    if (method === 'concat' || method === 'find' || method === 'slice' || method === 'pop') {
      this.runtime.add('arrayMethods')
      const helper = {
        concat: 'ts_runtime_arrayAppend', find: 'ts_runtime_arrayFind', slice: 'ts_runtime_arraySlice', pop: 'ts_runtime_arrayPop',
      }[method]
      const args = this.arguments(node, scope)
      if (receiver.kind !== 'name' || !args.length) return call(name(helper), [receiver, ...args])
      const saved = this.bindings.allocate('array_receiver')
      return {
        kind: 'sequence', first: { kind: 'assign-value', name: saved, value: receiver },
        last: call(name(helper), [name(saved), ...args]),
      }
    }
    if (method === 'push') {
      const values = node.arguments.map((argument) => {
        return this.expression(argument, scope)
      })
      return this.runtimeCall('arrayPush', [receiver, ...values])
    }
    if (method !== 'forEach' && method !== 'map' && method !== 'filter') return unsupported(member.name)
    const [callback] = node.arguments
    if (!callback || node.arguments.length !== 1) {
      return fail(node, `Array ${method} takes one callback.`)
    }
    this.values.kind(node)
    return this.runtimeCall(arrayCallbacks[method], [receiver, this.callback(callback, scope)])
  }

  private callback(node: ts.Expression, scope: Scope): Expression {
    this.values.require(node, 'callable')
    if (!ts.isArrowFunction(node) && !ts.isFunctionExpression(node)) return this.expression(node, scope)
    if (node.modifiers?.some((modifier) => modifier.kind !== ts.SyntaxKind.AsyncKeyword)) return unsupported(node)
    const callback = ts.isFunctionExpression(node) && node.name
      ? this.bindings.identifier(node.name) : this.bindings.allocate('callback')
    if (ts.isFunctionExpression(node) && needsReceiver(node)) {
      if (node.name) {
        scope.callbacks.push(...this.receiverDeclarations(callback, node, node.body))
        return this.callableReference(this.bindings.symbol(node.name), callback)
      }
      const receiver = this.bindings.allocate('receiver')
      scope.callbacks.push(this.function(callback, node, node.body, { receiver: name(receiver), receiverParameter: receiver }))
      return this.withFunctionSource(this.runtimeCall('receiverFunction', [{ kind: 'bind', name: callback }]), node)
    }
    const receiver = ts.isArrowFunction(node) ? scope.receiver : undefined
    const superHome = ts.isArrowFunction(node) ? scope.superHome : undefined
    const newTarget = ts.isArrowFunction(node) ? scope.newTarget : undefined
    scope.callbacks.push(this.function(callback, node, node.body, {
      ...(receiver && { receiver }), ...(superHome && { superHome }), ...(newTarget && { newTarget }),
    }))
    return this.withFunctionSource({ kind: 'bind', name: callback }, node)
  }

  private runtimeCall(helper: RuntimeFunction, args: readonly Expression[]): Expression {
    this.runtime.add(helper)
    return call(name(`ts_runtime_${helper}`), args)
  }

  private sharedBufferClass(): Expression {
    this.runtime.add('sharedBuffer')
    return name('ts_runtime_SharedArrayBuffer')
  }

  private dateClass(): Expression {
    this.runtime.add('date')
    return name('ts_runtime_Date')
  }

  private dateCall(node: ts.CallExpression, method: string, receiver: ts.Expression, scope: Scope): Expression {
    this.runtime.add('date')
    const value = this.expression(receiver, scope)
    const args = this.arguments(node, scope)
    const defaults = { toLocaleString: 'all', toLocaleDateString: 'date', toLocaleTimeString: 'time' } as const
    if (Object.hasOwn(defaults, method)) {
      this.runtime.add('intlDateFormat')
      const mode = { kind: 'string', value: defaults[method as keyof typeof defaults] } as const
      if (value.kind !== 'name' || !args.length) return call(name('ts_runtime_intlDateString'), [mode, value, ...args])
      const saved = this.bindings.allocate('locale_date')
      return {
        kind: 'sequence', first: { kind: 'assign-value', name: saved, value },
        last: call(name('ts_runtime_intlDateString'), [mode, name(saved), ...args]),
      }
    }
    const field = dateFields.get(method)
    if (field !== undefined) return call(this.member(value, 'UTCField'), [{ kind: 'number', value: field }, ...args])
    if (method === 'getTime' || method === 'valueOf') return call(this.member(value, 'GetTime'), args)
    if (method === 'toISOString' || method === 'toJSON') return call(this.member(value, method), args)
    return unsupported(node)
  }

  private errorClass(node: ts.Expression): Expression | undefined {
    if (!ts.isIdentifier(node) || !Object.hasOwn(errorConstructors, node.text) ||
        !this.bindings.isStandard(node, node.text)) return
    this.runtime.add('errors')
    return name(errorConstructors[node.text]!)
  }

  private errorOperation(helper: 'createError' | 'errorProperty' | 'errorSet' | 'errorString',
    args: readonly Expression[],
  ): Expression {
    this.runtime.add('errors')
    return call(name('ts_runtime_' + helper), args)
  }

  private errorMember(node: ts.PropertyAccessExpression | ts.ElementAccessExpression): Expression | undefined {
    const key = ts.isPropertyAccessExpression(node) ? node.name.text
      : ts.isStringLiteralLike(node.argumentExpression) ? node.argumentExpression.text : undefined
    if (!key || !['name', 'message', 'cause', 'stack'].includes(key)) return
    return { kind: 'string', value: key }
  }

  private record(node: ts.ObjectLiteralExpression, scope: Scope): Expression {
    if (node.properties.some((property) => ts.isMethodDeclaration(property) || ts.isAccessor(property) ||
        !!this.literalPrototype(property))) {
      return this.buildRecord(node, scope)
    }
    if (node.properties.some((property) => ts.isSpreadAssignment(property) ||
        property.name && ts.isComputedPropertyName(property.name))) {
      const parts = node.properties.map((property): Expression => {
        if (ts.isSpreadAssignment(property)) {
          return call(name('ts_runtime_recordSnapshot'), [this.recordSpreadSource(property.expression, scope)])
        }
        if (!ts.isPropertyAssignment(property) && !ts.isShorthandPropertyAssignment(property)) return unsupported(property)
        const value = ts.isPropertyAssignment(property) ? property.initializer : property.name
        return call(name('ts_runtime_RecordMap'), [this.propertyKey(property.name, scope), this.expression(value, scope)])
      })
      return this.runtimeCall('recordSpread', parts)
    }
    const fields = node.properties.map((property) => {
      if (!ts.isPropertyAssignment(property) && !ts.isShorthandPropertyAssignment(property)) {
        return unsupported(property)
      }
      const key = this.recordKey(property.name)
      const value = ts.isPropertyAssignment(property) ? property.initializer : property.name
      return { key: key.value, value: this.expression(value, scope) }
    })
    return { kind: 'record', fields }
  }

  private literalPrototype(property: ts.ObjectLiteralElementLike): ts.Expression | undefined {
    if (ts.isPropertyAssignment(property) &&
        (ts.isIdentifier(property.name) || ts.isStringLiteral(property.name)) && property.name.text === '__proto__') {
      return property.initializer
    }
  }

  private recordSpreadSource(node: ts.Expression, scope: Scope): Expression {
    const kind = this.values.kind(node)
    if (!['record', 'union', 'opaque', 'array', 'callable', 'instance', 'constructor', 'string', 'number', 'boolean',
      'bigint', 'symbol', 'null', 'undefined'].includes(kind)) return unsupported(node)
    return this.expression(node, scope)
  }

  private buildRecord(node: ts.ObjectLiteralExpression, scope: Scope): Expression {
    this.runtime.add('recordMap')
    const record = this.bindings.allocate('record')
    const receiver = name(record)
    const steps: Expression[] = [{ kind: 'assign-value', name: record, value: call(name('ts_runtime_RecordMap'), []) }]
    for (const property of node.properties) {
      const prototype = this.literalPrototype(property)
      if (prototype) {
        this.runtime.add('objectPrototype')
        steps.push(call(name('ts_runtime_literalPrototype'), [receiver, this.expression(prototype, scope)]))
        continue
      }
      if (ts.isSpreadAssignment(property)) {
        steps.push(this.runtimeCall('recordSpreadInto', [receiver, this.recordSpreadSource(property.expression, scope)]))
        continue
      }
      const key = this.propertyKey(property.name, scope)
      if (ts.isMethodDeclaration(property) || ts.isAccessor(property)) {
        if (!property.body) return unsupported(property)
        rejectDecorators(property)
        const thisValue = this.bindings.allocate('receiver')
        const callback = this.bindings.allocate('object_method')
        scope.callbacks.push(this.function(callback, property, property.body, {
          receiver: name(thisValue), receiverParameter: thisValue,
        }))
        if (ts.isMethodDeclaration(property)) {
          this.runtime.add('recordCall')
          const method = call(name('ts_runtime_RecordMethod'), [name(callback)])
          steps.push(call(this.member(receiver, 'SetData'), [key, this.withFunctionSource(method, property)]))
        } else steps.push(call(this.member(receiver, 'SetAccessor'), [
          key, { kind: 'string', value: ts.isGetAccessorDeclaration(property) ? 'get' : 'set' }, name(callback),
        ]))
      } else if (ts.isPropertyAssignment(property) || ts.isShorthandPropertyAssignment(property)) {
        const value = ts.isPropertyAssignment(property) ? property.initializer : property.name
        steps.push(call(this.member(receiver, 'SetData'), [key, this.expression(value, scope)]))
      } else return unsupported(property)
    }
    return steps.reduceRight<Expression>((last, first) => ({ kind: 'sequence', first, last }), receiver)
  }

  private recordField(
    node: ts.PropertyAccessExpression | ts.ElementAccessExpression, receiver: Expression, scope: Scope,
  ): { target: IndexedValue; optional: boolean } {
    const field = ts.isPropertyAccessExpression(node) ? node.name : node.argumentExpression
    const literal = ts.isPropertyAccessExpression(node) || ts.isStringLiteral(field) || ts.isNumericLiteral(field)
    const key = literal ? this.recordKey(field) : this.dataKey(field as ts.Expression, scope)
    const optional = key.kind !== 'string' || this.values.optionalRecordField(node.expression, key.value, field)
    return { target: { kind: 'indexed', object: receiver, index: key }, optional }
  }

  private recordKey(node: ts.Node): { kind: 'string'; value: string } {
    if (!ts.isIdentifier(node) && !ts.isStringLiteral(node) && !ts.isNumericLiteral(node)) return unsupported(node)
    if (/[\u0000\p{Surrogate}]/u.test(node.text)) {
      return fail(node, 'This name cannot be used as a record field.')
    }
    return { kind: 'string', value: node.text }
  }

  private propertyKey(node: ts.PropertyName, scope: Scope): Expression {
    return ts.isComputedPropertyName(node) ? this.dataKey(node.expression, scope) : this.recordKey(node)
  }

  private symbolProperty(node: ts.PropertyAccessExpression | ts.ElementAccessExpression): IndexedValue | undefined {
    const receiver = node.expression
    if (!ts.isIdentifier(receiver) || !this.bindings.isStandard(receiver, 'Symbol')) return
    const key = ts.isPropertyAccessExpression(node) ? node.name : node.argumentExpression
    if ((!ts.isPropertyAccessExpression(node) || !ts.isIdentifier(key)) && !ts.isStringLiteralLike(key)) return
    if (!this.bindings.isAddedProperty(receiver, key.text)) return
    return { kind: 'indexed', object: this.runtimeCall('symbolProperties', []), index: this.recordKey(key) }
  }

  private dataKey(node: ts.Expression, scope: Scope): Expression {
    const kind = this.values.kind(node)
    if (kind === 'symbol' || kind === 'union' || kind === 'opaque') {
      return this.runtimeCall('propertyKey', [this.expression(node, scope)])
    }
    if (kind !== 'number' && kind !== 'string') return unsupported(node)
    return this.toString(node, scope)
  }

  private recordLoop(node: ts.ForInStatement, scope: Scope): Statement[] {
    const kind = this.values.kind(node.expression)
    if (kind !== 'record' && kind !== 'array' && !usesDynamicDispatch(kind)) return unsupported(node.expression)
    const record = this.bindings.allocate('enumerated_record')
    const key = this.bindings.allocate('key')
    const prepare = this.iterationBinding(node.initializer, name(key), scope)
    return [
      { kind: 'declaration', scope: scope.kind, name: record, value: this.expression(node.expression, scope) },
      {
        kind: 'array-loop', scope: scope.kind,
        items: this.enumerationKeys(kind, name(record)),
        arrayName: this.bindings.allocate('keys'), indexName: this.bindings.allocate('key_index'), itemName: key,
        body: [{
          kind: 'if', test: this.enumerationHas(kind, name(key), name(record)),
          then: [...prepare, ...this.branch(node.statement, scope)],
        }],
      },
    ]
  }

  private enumerationKeys(kind: string, value: Expression): Expression {
    if (kind === 'opaque' || kind === 'union') return this.runtimeCall('dynamicEnumeration', [value])
    if (kind !== 'record') return this.runtimeCall('arrayKeys', [value])
    this.runtime.add('recordKeys')
    return call(name('ts_runtime_recordEnumeration'), [value])
  }

  private enumerationHas(kind: string, key: Expression, value: Expression): Expression {
    if (kind === 'opaque' || kind === 'union') {
      this.runtime.add('dynamicEnumeration')
      return call(name('ts_runtime_enumerationHas'), [key, value])
    }
    return this.runtimeCall(kind === 'record' ? 'recordHas' : 'arrayHas', [key, value])
  }

  private iteratorLoop(node: ts.ForOfStatement, scope: Scope): Statement[] {
    if (node.awaitModifier) return unsupported(node.awaitModifier)
    const iterator = this.bindings.allocate('iterator')
    const result = this.bindings.allocate('iteration')
    const next = name(result)
    const current = name(iterator)
    const active = this.bindings.allocate('iterator_active')
    const error = this.bindings.allocate('exception')
    const close: Statement = { kind: 'expression', expression: call(this.member(current, 'Close'), []) }
    const mark = (value: boolean): Statement => ({ kind: 'assignment', name: active, value: { kind: 'boolean', value } })
    const bindings = this.iterationBinding(node.initializer, call(name('ts_runtime_iteratorValue'), [next]), scope)
    return [
      { kind: 'declaration', scope: scope.kind, name: iterator, value: this.iterationSource(this.expression(node.expression, scope), false) },
      { kind: 'declaration', scope: scope.kind, name: active, value: { kind: 'boolean', value: false } },
      {
        kind: 'try',
        body: [{ kind: 'while', test: { kind: 'boolean', value: true }, body: [
          mark(false),
          { kind: 'declaration', scope: scope.kind, name: result, value: call(this.member(current, 'Next'), []) },
          { kind: 'if', test: call(name('ts_runtime_iteratorDone'), [next]), then: [{ kind: 'break' }] },
          mark(true),
          ...bindings, ...this.branch(node.statement, scope),
        ] }],
        catch: { binding: error, body: [
          { kind: 'if', test: name(active), then: [mark(false), { kind: 'try', body: [close], catch: { body: [] } }] },
          { kind: 'throw', value: name(error) },
        ] },
        finally: [{ kind: 'if', test: name(active), then: [close] }],
      },
    ]
  }

  private iterationBinding(
    binding: ts.ForInitializer, value: Expression, scope: Scope,
  ): Statement[] {
    if (!ts.isVariableDeclarationList(binding)) {
      const assignment = this.iterationAssignment(binding, value, scope)
      return [this.expressionEffect(binding, assignment, scope)]
    }
    const [declaration] = binding.declarations
    if (!declaration || binding.flags & ts.NodeFlags.Using) {
      return unsupported(binding)
    }
    return binding.flags & ts.NodeFlags.BlockScoped
      ? this.unpackBinding(declaration.name, value, scope) : this.bindVar(declaration.name, value, scope)
  }

  private iterationAssignment(binding: ts.Expression, value: Expression, scope: Scope): Expression {
    return ts.isArrayLiteralExpression(binding) || ts.isObjectLiteralExpression(binding)
      ? this.unpackAssignment(binding, value, scope) : this.writeTarget(binding, value, scope)
  }

  private arrayLoop(node: ts.ForOfStatement, scope: Scope): Statement {
    const binding = node.initializer
    if (node.awaitModifier) return unsupported(node.awaitModifier)
    const kind = this.values.kind(node.expression)
    if (kind !== 'array' && kind !== 'string') return unsupported(node.expression)
    const value = this.expression(node.expression, scope)
    const declaration = ts.isVariableDeclarationList(binding) ? binding.declarations[0] : undefined
    const identifier = declaration && ts.isVariableDeclarationList(binding) &&
      (binding.flags & ts.NodeFlags.Let || binding.flags & ts.NodeFlags.Const) &&
      !(binding.flags & ts.NodeFlags.Using) && ts.isIdentifier(declaration.name) ? declaration.name : undefined
    const itemName = identifier ? this.bindings.identifier(identifier) : this.bindings.allocate('item')
    return {
      kind: 'array-loop', scope: scope.kind, items: kind === 'string' ? this.runtimeCall('stringItems', [value]) : value,
      arrayName: this.bindings.allocate('loop_items'), indexName: this.bindings.allocate('loop_index'),
      itemName, body: [
        ...(identifier ? [] : this.iterationBinding(binding, name(itemName), scope)),
        ...this.branch(node.statement, scope),
      ],
    }
  }

  private stringValue(node: ts.Node & { text: string }): Expression {
    return { kind: 'string', value: node.text }
  }

  private template(node: ts.TemplateExpression, scope: Scope): Expression {
    let value = this.stringValue(node.head)
    for (const span of node.templateSpans) {
      value = { kind: 'binary', operator: '.', left: value, right: this.toString(span.expression, scope) }
      if (span.literal.text) {
        value = { kind: 'binary', operator: '.', left: value, right: this.stringValue(span.literal) }
      }
    }
    return value
  }

  private taggedTemplate(node: ts.TaggedTemplateExpression, scope: Scope): Expression {
    const { template } = node
    const tag = this.callTargetSyntax(node.tag)
    const spans = ts.isTemplateExpression(template) ? template.templateSpans : []
    const literals = [ts.isTemplateExpression(template) ? template.head : template, ...spans.map((span) => span.literal)]
    const cooked: Expression = { kind: 'array', elements: literals.map((literal) => this.stringValue(literal)) }
    const raw: Expression = { kind: 'array', elements: literals.map((literal) => ({
      kind: 'string', value: (literal.rawText ?? literal.text).replace(/\r\n?/g, '\n'),
    })) }
    const site = this.runtimeCall('template', [{ kind: 'string', value: this.bindings.allocate('template') }, cooked, raw])
    const args = [site, ...spans.map((span) => this.expression(span.expression, scope))]
    if (ts.isPropertyAccessExpression(tag) && ts.isIdentifier(tag.expression) &&
        this.bindings.isStandard(tag.expression, 'String') && tag.name.text === 'raw') {
      return this.runtimeCall('stringRaw', args)
    }
    if (ts.isPropertyAccessExpression(tag) || ts.isElementAccessExpression(tag)) {
      const kind = this.values.kind(tag.expression)
      if (usesDynamicDispatch(kind) || kind === 'record' || kind === 'instance' || kind === 'constructor') {
        return this.callDynamicMember(tag, args, this.expression(tag.expression, scope), scope)
      }
    }
    return call(this.expression(tag, scope), args)
  }
}
