import ts from 'typescript'
import { call, member, name } from '../../ahk.js'
import type { Expression, FunctionDeclaration, Statement } from '../../ahk.js'
import { containsSuspension, suspendedLoop } from '../suspension.js'
import type { SuspensionExpression, SuspensionKind } from '../suspension.js'
import { evaluateSuspended } from '../suspended-expression.js'
import type { SuspensionSite } from '../suspended-expression.js'
import { sourcePosition, unsupported } from '../diagnostic.js'
import { bindingIdentifiers } from '../hoist.js'
import type { Scope, SuspensionCleanup, LoweringContext } from './context.js'
import { isBlockFunction } from './function-syntax.js'
import { usesDynamicDispatch } from '../values.js'

export class SuspensionLowering {
  constructor(private readonly context: Pick<LoweringContext,
    'assignments' | 'bindings' | 'classes' | 'expressions' | 'runtime' | 'runtimeCall' | 'statements' |
    'suspendedLoops' | 'values'
  >) {}

  private completeSuspension(scope: Scope, value?: Expression): Statement[] {
    const result = value ?? this.context.runtimeCall('undefined', [])
    const completed = scope.generator
      ? call(member(name(scope.generator), 'Finish'), [result])
      : result
    return this.leaveRegion(completed, scope.cleanup)
  }

  suspensionReturn(scope: Scope, value?: Expression): Statement[] {
    return value && scope.asyncResult && scope.generator
      ? this.awaitValue(value, scope, (resolved, resumed) => this.completeSuspension(resumed, resolved))
      : this.completeSuspension(scope, value)
  }

  suspensionKind(scope: Scope): SuspensionKind {
    return scope.generator ? scope.asyncResult ? 'both' : 'yield' : 'await'
  }

  continuation(target: string, args: readonly Expression[] = []): Expression {
    const callback = name(target)
    const bound = args.length ? call(member(callback, 'Bind'), args) : callback
    return call(name('ts_runtime_Continuation'), [bound])
  }

  jump(target: string, args?: readonly Expression[]): Statement[] {
    return [{ kind: 'return', value: this.continuation(target, args) }]
  }

  leaveRegion(
    completion: Expression, cleanup: SuspensionCleanup | undefined, boundary?: SuspensionCleanup,
  ): Statement[] {
    const exited: SuspensionCleanup[] = []
    for (let region = cleanup; region && region !== boundary; region = region.parent) exited.push(region)
    const value = exited.reduceRight((pending, region) => this.continuation(region.callback, [pending]), completion)
    return [{ kind: 'return', value }]
  }

  continuationBody(scope: Scope, body: readonly Statement[]): Statement[] {
    const anchor: Statement[] = scope.closureAnchor ? [{
      kind: 'declaration', scope: 'local', name: scope.closureAnchor, value: { kind: 'boolean', value: false },
    }] : []
    if (!scope.exceptionHandler) return [...scope.callbacks, ...anchor, ...body]
    const error = this.context.bindings.allocate('exception')
    return [...scope.callbacks, ...anchor, {
      kind: 'try', body, catch: { binding: error, body: this.jump(scope.exceptionHandler, [name(error)]) },
    }]
  }

  asyncStart(outer: Scope, body: ts.ConciseBody, defaults: Statement[]) {
    const asyncResult = this.context.bindings.allocate('promise')
    const start = this.context.bindings.allocate('async_start')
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
      ...(outer.argumentsObject && { argumentsObject: outer.argumentsObject }),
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

  syncStatements(nodes: readonly ts.Statement[], scope: Scope): Statement[] {
    if (!nodes.some((node) => this.context.bindings.needsIterationScope(node))) return this.context.statements.lowerList(nodes, scope)
    this.context.runtime.add('continuation')
    const entry = this.context.bindings.allocate('control_entry')
    this.continuationPhase(entry, { ...scope, syncContinuation: true }, (phase) => this.suspensionStatements(nodes, phase))
    return [{ kind: 'return', value: call(name('ts_runtime_runContinuation'), [call(name(entry), [])]) }]
  }

  suspensionStatements(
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
            const name = this.context.bindings.identifier(identifier)
            if (!bindings.has(name)) statements.push({ kind: 'declaration', scope: 'local', name })
            bindings.add(name)
          }
        }
      }
      scope.sharedBindings = bindings
      for (const declaration of functions) this.context.statements.lower(declaration, scope)
      nodes = nodes.filter(node => !isBlockFunction(node))
    }
    const kind = this.suspensionKind(scope)
    const requiresContinuation = (node: ts.Node) => this.context.bindings.needsIterationScope(node) || containsSuspension(node, kind)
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
        const after = this.context.bindings.allocate('suspended_loop_after')
        this.continuationPhase(after, scope, rest)
        const body = ts.isForOfStatement(loop) || ts.isForInStatement(loop)
          ? this.context.suspendedLoops.suspendedEnumeration(loop, scope, after)
          : this.context.suspendedLoops.suspensionLoop(loop, scope, after)
        return [...statements, ...body]
      }
      if (ts.isTryStatement(node) && requiresContinuation(node)) {
        const after = this.context.bindings.allocate('after_try')
        this.continuationPhase(after, scope, rest)
        return [...statements, ...this.suspendedTry(node, scope, after)]
      }
      if ((ts.isSwitchStatement(node) || ts.isLabeledStatement(node)) && requiresContinuation(node)) {
        const after = this.context.bindings.allocate(ts.isSwitchStatement(node) ? 'after_switch' : 'after_label')
        this.continuationPhase(after, scope, rest)
        const target = this.suspensionJumpScope(scope, node, after)
        const body = ts.isSwitchStatement(node)
          ? this.suspendedSwitch(node, target, after)
          : this.suspensionStatements([node.statement], target, () => this.jump(after))
        return [...statements, ...body]
      }
      if ((ts.isIfStatement(node) || ts.isBlock(node)) && requiresContinuation(node)) {
        const continuation = this.context.bindings.allocate('after_branch')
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
          return [...statements, ...this.suspensionExpression(scope, (phase) => this.context.classes.runtimeClass(node, phase), (value, resumed) => [
            { ...this.context.statements.initializeBinding(this.context.classes.classBinding(node), value, resumed), source: sourcePosition(node) },
            ...rest(resumed),
          ])]
        }
        if (ts.isExportAssignment(node) && !node.isExportEquals) {
          const binding = this.context.bindings.defaultExport(node)
          return [...statements, ...this.suspensionValue(node.expression, scope, (value, resumed) => [
            { ...this.context.statements.initializeBinding(binding, value, resumed), source: sourcePosition(node) },
            ...rest(resumed),
          ])]
        }
        if (ts.isVariableStatement(node)) {
          return [...statements, ...this.suspensionDeclarations(node.declarationList, scope, rest)]
        }
        if (ts.isExpressionStatement(node)) {
          return [...statements, ...this.suspensionValue(node.expression, scope, (value, resumed) => [
            this.context.statements.expressionEffect(node.expression, value, resumed), ...rest(resumed),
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
      statements.push(...this.context.statements.lower(node, scope))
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

  resourceRegion(
    scope: Scope, async: boolean,
    body: (phase: Scope, stack: string, finish: () => Statement[]) => Statement[],
    finish: (resumed: Scope) => Statement[],
  ): Statement[] {
    const stack = this.context.bindings.allocate('resources')
    const enter = this.context.bindings.allocate('resource_enter')
    const after = this.context.bindings.allocate('after_resources')
    const close = this.context.bindings.allocate('dispose_resources')
    const onError = this.context.bindings.allocate('dispose_on_throw')
    const pending = this.context.bindings.allocate('completion')
    const error = this.context.bindings.allocate('exception')
    const failed = { kind: 'boolean', value: true } as const
    const succeeded = { kind: 'boolean', value: false } as const
    this.context.runtime.add(async ? 'asyncDispose' : 'dispose')

    const dispose = (phase: Scope, completion: Expression, failed: Expression, prior: Expression): Statement[] => {
      if (!async) return [{
        kind: 'return', value: call(name('ts_runtime_disposeStack'), [name(stack), completion, failed, prior]),
      }]
      const resume = this.context.bindings.allocate('disposal_result')
      const rejected = this.context.bindings.allocate('disposal_failed')
      const problem = this.context.bindings.allocate('disposal_error')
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

  suspensionResourceDeclarations(
    list: ts.VariableDeclarationList, scope: Scope, stack: string, finish: (resumed: Scope) => Statement[],
  ): Statement[] {
    const async = (list.flags & ts.NodeFlags.AwaitUsing) === ts.NodeFlags.AwaitUsing
    if (async && !scope.asyncResult) return unsupported(list)
    const next = (index: number, target: Scope): Statement[] => {
      const declaration = list.declarations[index]
      if (!declaration) return finish(target)
      if (!ts.isIdentifier(declaration.name) || !declaration.initializer) return unsupported(declaration)
      const binding = this.context.bindings.identifier(declaration.name)
      return this.suspensionValue(declaration.initializer, target, (value, resumed) => [
        this.registerResource(declaration, binding, value, resumed, stack, async),
        ...next(index + 1, resumed),
      ])
    }
    return next(0, scope)
  }

  registerResource(
    declaration: ts.VariableDeclaration, binding: string, value: Expression, scope: Scope, stack: string, async: boolean,
  ): Statement {
    return {
      ...this.context.statements.initializeBinding(binding,
        call(name('ts_runtime_registerResource'), [name(stack), value, { kind: 'boolean', value: async }]), scope),
      source: sourcePosition(declaration),
    }
  }

  private suspendedSwitch(node: ts.SwitchStatement, scope: Scope, after: string): Statement[] {
    const clauses = node.caseBlock.clauses
    return this.suspensionValue(node.expression, scope, (value, target) => {
      const discriminant = this.context.bindings.allocate('switch_value')
      const enter = this.context.bindings.allocate('switch_enter')
      const localBindings = new Set<string>()
      for (const clause of clauses) for (const statement of clause.statements) {
        if (!ts.isVariableStatement(statement) || !(statement.declarationList.flags & ts.NodeFlags.BlockScoped)) continue
        for (const declaration of statement.declarationList.declarations) {
          for (const binding of bindingIdentifiers(declaration.name)) localBindings.add(this.context.bindings.identifier(binding))
        }
      }
      this.continuationPhase(enter, target, (entry) => {
        const bodies = clauses.map(() => this.context.bindings.allocate('case_body'))
        const selection = clauses.flatMap((clause, index) => ts.isCaseClause(clause)
          ? [{ clause, index, test: this.context.bindings.allocate('case_test') }] : [])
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
            kind: 'if', test: this.context.runtimeCall('strictEqual', [name(discriminant), selected]),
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

  suspensionValue(
    node: ts.Expression, scope: Scope, then: (value: Expression, resumed: Scope) => Statement[], condition = false,
  ): Statement[] {
    const kind = this.suspensionKind(scope)
    const lower = (target: Scope) => condition ? this.context.expressions.truthy(node, target) : this.context.expressions.lower(node, target)
    if (!containsSuspension(node, kind)) return then(lower(scope), scope)
    return this.suspensionExpression(scope, lower, then)
  }

  suspensionExpression(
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
      allocate: (label) => this.context.bindings.allocate(label),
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
        const callback = this.context.bindings.allocate('expression_join')
        const value = this.context.bindings.allocate('expression_result')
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
    const start = this.context.bindings.allocate('pattern_start')
    const after = this.context.bindings.allocate('pattern_after')
    const close = this.context.bindings.allocate('pattern_close')
    const onError = this.context.bindings.allocate('pattern_close_on_throw')
    const pending = this.context.bindings.allocate('completion')
    const error = this.context.bindings.allocate('exception')
    const closeCursor = member(name(cursor), 'Close')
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
      { kind: 'declaration', scope: 'local', name: this.context.bindings.allocate('discard'), value: result },
      ...this.jump(close, [this.continuation(after)]),
    ]))
    return [
      { kind: 'declaration', scope: scope.kind, name: cursor, value: call(name('ts_runtime_PatternIterator'), [value]), source },
      ...this.jump(start),
    ]
  }

  suspensionDeclarations(
    list: ts.VariableDeclarationList, scope: Scope, then: (resumed: Scope) => Statement[],
  ): Statement[] {
    if (list.flags & ts.NodeFlags.Using) return unsupported(list)
    const blockScoped = list.flags & ts.NodeFlags.BlockScoped
    const next = (index: number, target: Scope): Statement[] => {
      const declaration = list.declarations[index]
      if (!declaration) return then(target)
      const { initializer, name: binding } = declaration
      if (!initializer) return [
        ...this.context.statements.variableDeclaration(declaration, list.flags, target), ...next(index + 1, target),
      ]
      return this.suspensionValue(initializer, target, (value, resumed) =>
        this.context.assignments.suspensionBinding(binding, value, resumed, !!blockScoped, (phase) => next(index + 1, phase)))
    }
    return next(0, scope)
  }

  continuationPhase(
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
      const callback = this.context.bindings.allocate('finally')
      const pending = this.context.bindings.allocate('completion')
      this.continuationPhase(callback, scope, (phase) => this.suspensionStatements(
        block.statements, phase, () => [{ kind: 'return', value: name(pending) }],
      ), [{ name: pending }])
      const cleanup = { callback, ...(scope.cleanup && { parent: scope.cleanup }) }
      guarded.cleanup = cleanup

      const error = this.context.bindings.allocate('exception')
      const rethrow = this.context.bindings.allocate('rethrow')
      this.continuationPhase(rethrow, scope, () => [{ kind: 'throw', value: name(error) }], [{ name: error }])
      const onError = this.context.bindings.allocate('unwind')
      this.continuationPhase(onError, scope, () =>
        this.leaveRegion(this.continuation(rethrow, [name(error)]), cleanup, scope.cleanup), [{ name: error }])
      guarded.exceptionHandler = onError
    }

    const finish = (phase: Scope) => this.leaveRegion(this.continuation(after), phase.cleanup, scope.cleanup)
    if (node.catchClause) {
      const clause = node.catchClause
      const binding = clause.variableDeclaration?.name
      const error = binding && ts.isIdentifier(binding) ? this.context.bindings.identifier(binding) : this.context.bindings.allocate('caught')
      const callback = this.context.bindings.allocate('catch')
      this.continuationPhase(callback, guarded, (phase) => {
        const execute = (resumed: Scope) => this.suspensionStatements(clause.block.statements, resumed, finish)
        return binding && !ts.isIdentifier(binding)
          ? this.context.assignments.suspensionBinding(binding, name(error), phase, true, execute) : execute(phase)
      }, [{ name: error }])
      guarded.exceptionHandler = callback
    }
    const enter = this.context.bindings.allocate('try')
    this.continuationPhase(enter, guarded, (phase) => this.suspensionStatements(node.tryBlock.statements, phase, finish))
    return this.jump(enter)
  }

  suspensionJumpScope(
    scope: Scope, node: ts.Statement, after: string, next?: string, outside = scope,
  ): Scope {
    const jump = {
      ...(next && { next: { callback: next, ...(scope.cleanup && { cleanup: scope.cleanup }) } }),
      after: { callback: after, ...(outside.cleanup && { cleanup: outside.cleanup }) },
    }
    return { ...scope, suspensionJumps: new Map(scope.suspensionJumps).set(node, jump) }
  }

  generatorStart(outer: Scope, nodes: readonly ts.Statement[], async: boolean): FunctionDeclaration {
    const generator = this.context.bindings.allocate('generator')
    const operation = this.context.bindings.allocate('operation')
    const sent = this.context.bindings.allocate('sent')
    const step = this.context.bindings.allocate('step')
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
    const callback = this.context.bindings.allocate('resume')
    const value = this.context.bindings.allocate('sent')
    const operation = this.context.bindings.allocate('operation')
    const parameters = [{ name: this.context.bindings.allocate('frame') }, { name: operation }, { name: value }]
    const frame = name(scope.generator!)
    const prologue: Statement[] = []
    let suspended: Expression
    prologue.push({
      kind: 'if', test: this.context.expressions.binary('==', name(operation), { kind: 'number', value: 1 }),
      then: this.completeSuspension(resumed, name(value)),
    }, {
      kind: 'if', test: this.context.expressions.binary('==', name(operation), { kind: 'number', value: 2 }),
      then: [{ kind: 'throw', value: name(value) }],
    })
    if (expression.asteriskToken) {
      const operand = expression.expression
      if (!operand) return unsupported(expression)
      const kind = this.context.values.kind(operand)
      const async = !!scope.asyncResult
      if (kind !== 'array' && kind !== 'iterator' && kind !== 'string' &&
          !usesDynamicDispatch(kind) && !this.context.values.isNever(operand) &&
          !(async && kind === 'async-iterator') && !this.context.values.isIterable(operand, async)) {
        return unsupported(expression)
      }
      const args = [frame, input, name(callback)]
      suspended = async ? call(name('ts_runtime_asyncYieldFrom'), args) : this.context.runtimeCall('yieldFrom', args)
    } else suspended = call(member(frame, 'Yield'), [name(callback), input])
    const body = [...prologue, ...then(name(value), resumed)]
    const source = sourcePosition(expression)
    scope.callbacks.push({
      kind: 'function', name: callback, parameters, globals: [...resumed.globals],
      body: this.continuationBody(resumed, body), source,
    })
    return [{ kind: 'return', value: suspended, source }]
  }

  awaitValue(
    input: Expression, scope: Scope, then: (value: Expression, resumed: Scope) => Statement[],
    reject = (value: Expression, _resumed: Scope): Statement[] => [{ kind: 'throw', value }],
  ): Statement[] {
    const callback = this.context.bindings.allocate('resume')
    const state = this.context.bindings.allocate('promise_state')
    const value = this.context.bindings.allocate('resolved')
    this.continuationPhase(callback, scope, (phase) => [
      {
        kind: 'if', test: this.context.expressions.binary('==', name(state), { kind: 'number', value: 2 }),
        then: reject(name(value), phase),
      },
      ...then(name(value), phase),
    ], [{ name: state }, { name: value }])
    return [{ kind: 'return', value: call(name('ts_runtime_awaitValue'), [input, name(scope.asyncResult!), name(callback)]) }]
  }
}
