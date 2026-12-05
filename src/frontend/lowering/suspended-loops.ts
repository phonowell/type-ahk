import ts from 'typescript'
import { call, member, name } from '../../ahk.js'
import type { Expression, Statement } from '../../ahk.js'
import { containsSuspension } from '../suspension.js'
import type { EnumerationLoop, SuspensionLoop } from '../suspension.js'
import { sourcePosition, unsupported } from '../diagnostic.js'
import { bindingIdentifiers } from '../hoist.js'
import type { Scope, LoweringContext } from './context.js'
import { usesDynamicDispatch } from '../values.js'

export class SuspendedLoopLowering {
  constructor(private readonly context: Pick<LoweringContext,
    'assignments' | 'bindings' | 'expressions' | 'runtime' | 'runtimeCall' | 'statements' |
    'suspension' | 'values'
  >) {}

  suspensionLoop(loop: SuspensionLoop, scope: Scope, after: string): Statement[] {
    const initializer = ts.isForStatement(loop) ? loop.initializer : undefined
    const increment = ts.isForStatement(loop) ? loop.incrementor : undefined
    const condition = ts.isForStatement(loop) ? loop.condition : loop.expression
    const prepare = (target: Scope, outside = target): Statement[] => {
      if (ts.isForStatement(loop) && initializer && ts.isVariableDeclarationList(initializer) &&
          initializer.flags & ts.NodeFlags.Let && this.context.bindings.needsIterationScope(loop)) {
        return this.capturedForLoop(loop, initializer, target, after)
      }
      const check = this.context.bindings.allocate('suspended_loop_check')
      const body = this.context.bindings.allocate('suspended_loop_body')
      const next = increment ? this.context.bindings.allocate('suspended_loop_next') : check
      const loopScope = this.context.suspension.suspensionJumpScope(target, loop, after, next, outside)
      const child = loop.statement
      this.context.suspension.continuationPhase(body, loopScope, (iteration) => this.context.suspension.suspensionStatements(
        ts.isBlock(child) ? child.statements : [child], iteration, () => this.context.suspension.jump(next),
      ))
      this.context.suspension.continuationPhase(check, loopScope, (checking) => {
        if (!condition) return this.context.suspension.jump(body)
        return this.context.suspension.suspensionValue(condition, checking, (test) => [{
          kind: 'if', test, then: this.context.suspension.jump(body),
          otherwise: this.context.suspension.leaveRegion(this.context.suspension.continuation(after), checking.cleanup, outside.cleanup),
          source: sourcePosition(condition),
        }], true)
      })
      if (increment) {
        this.context.suspension.continuationPhase(next, loopScope, (stepping) => this.context.suspension.suspensionValue(increment, stepping, (value, resumed) => [
          this.context.statements.expressionEffect(increment, value, resumed), ...this.context.suspension.jump(check),
        ]))
      }
      return this.context.suspension.jump(ts.isDoStatement(loop) ? body : check)
    }
    if (!initializer) return prepare(scope)
    if (ts.isVariableDeclarationList(initializer)) {
      if (initializer.flags & ts.NodeFlags.Using) {
        const async = (initializer.flags & ts.NodeFlags.AwaitUsing) === ts.NodeFlags.AwaitUsing
        return this.context.suspension.resourceRegion(scope, async, (phase, stack) =>
          this.context.suspension.suspensionResourceDeclarations(initializer, phase, stack, (resumed) => prepare(resumed, scope)),
        () => this.context.suspension.jump(after))
      }
      return this.context.suspension.suspensionDeclarations(initializer, scope, prepare)
    }
    return this.context.suspension.suspensionValue(initializer, scope, (value, resumed) => [
      this.context.statements.expressionEffect(initializer, value, resumed), ...prepare(resumed),
    ])
  }

  private capturedForLoop(
    loop: ts.ForStatement, initializer: ts.VariableDeclarationList, scope: Scope, after: string,
  ): Statement[] {
    const entry = this.context.bindings.allocate('iteration')
    const first = this.context.bindings.allocate('first_iteration')
    const bindings = initializer.declarations.flatMap(({ name }) => bindingIdentifiers(name))
      .map((binding) => this.context.bindings.identifier(binding))
    const values = bindings.map(name)
    const initial = { kind: 'boolean', value: true } as const
    const subsequent = { kind: 'boolean', value: false } as const
    this.context.suspension.continuationPhase(entry, scope, (iteration) => {
      const next = this.context.bindings.allocate('next_iteration')
      const check = this.context.bindings.allocate('iteration_test')
      const body = this.context.bindings.allocate('iteration_body')
      this.context.suspension.continuationPhase(next, iteration, () => this.context.suspension.jump(entry, [subsequent, ...values]))
      const loopScope = this.context.suspension.suspensionJumpScope(iteration, loop, after, next)
      const child = loop.statement
      this.context.suspension.continuationPhase(body, loopScope, (phase) => this.context.suspension.suspensionStatements(
        ts.isBlock(child) ? child.statements : [child], phase, () => this.context.suspension.jump(next),
      ))
      const { condition, incrementor } = loop
      this.context.suspension.continuationPhase(check, iteration, (phase) => condition
        ? this.context.suspension.suspensionValue(condition, phase, (test) => [{
          kind: 'if', test, then: this.context.suspension.jump(body), otherwise: this.context.suspension.jump(after), source: sourcePosition(condition),
        }], true)
        : this.context.suspension.jump(body))
      if (!incrementor) return this.context.suspension.jump(check)
      return [
        { kind: 'if', test: name(first), then: this.context.suspension.jump(check) },
        ...this.context.suspension.suspensionValue(incrementor, iteration, (value, resumed) => [
          this.context.statements.expressionEffect(incrementor, value, resumed), ...this.context.suspension.jump(check),
        ]),
      ]
    }, [{ name: first }, ...bindings.map((name) => ({ name }))])
    return this.context.suspension.jump(entry, [initial, ...values])
  }

  suspendedEnumeration(loop: EnumerationLoop, scope: Scope, after: string): Statement[] {
    const async = ts.isForOfStatement(loop) && !!loop.awaitModifier
    if (async && !scope.asyncResult) return unsupported(loop.awaitModifier!)
    const keys = ts.isForInStatement(loop)
    const kind = this.context.values.kind(loop.expression)
    const iterator = ts.isForOfStatement(loop) && kind !== 'array' && kind !== 'string' &&
      (usesDynamicDispatch(kind) || kind === 'iterator' || async && kind === 'async-iterator' ||
        this.context.values.isIterable(loop.expression, async))
    if (!keys && !iterator && kind !== 'array' && kind !== 'string') return unsupported(loop.expression)

    const prepare = (value: Expression, target: Scope): Statement[] => {
      if (ts.isForOfStatement(loop) && (async || iterator)) {
        const source = this.context.statements.iterationSource(value, async)
        return this.suspendedIterator(loop, source, target, after)
      }
      const source = this.context.bindings.allocate('enumeration_source')
      const items = this.context.bindings.allocate('enumeration_items')
      const index = this.context.bindings.allocate('enumeration_index')
      const item = this.context.bindings.allocate('enumeration_item')
      const step = this.context.bindings.allocate('enumeration_step')
      const iterationScope = this.context.suspension.suspensionJumpScope(target, loop, after, step)
      const child = loop.statement
      const zero: Expression = { kind: 'number', value: 0 }
      const one: Expression = { kind: 'number', value: 1 }
      const readItem = this.context.runtimeCall(!keys && kind === 'array' ? 'arrayGet' : 'arrayAt', [name(items), name(index)])
      this.context.suspension.continuationPhase(step, iterationScope, (phase) => [
        {
          kind: 'if', test: this.context.expressions.binary('>=', name(index), member(name(items), 'Length')),
          then: this.context.suspension.jump(after),
        },
        { kind: 'declaration', scope: phase.kind, name: item, value: readItem },
        { kind: 'assignment', name: index, value: this.context.expressions.binary('+', name(index), one) },
        ...(keys ? [{
          kind: 'if' as const,
          test: { kind: 'unary' as const, operator: '!' as const,
            operand: this.context.statements.enumerationHas(name(item), name(source)) },
          then: this.context.suspension.jump(step),
        }] : []),
        ...this.iterationBody(loop.initializer, child, name(item), phase, step),
      ])
      const list = keys
        ? this.context.statements.enumerationKeys(name(source))
        : kind === 'string' ? this.context.runtimeCall('stringItems', [name(source)]) : name(source)
      return [
        { kind: 'declaration', scope: target.kind, name: source, value },
        { kind: 'declaration', scope: target.kind, name: items, value: list },
        { kind: 'declaration', scope: target.kind, name: index, value: zero },
        ...this.context.suspension.jump(step),
      ]
    }
    return this.context.suspension.suspensionValue(loop.expression, scope, prepare)
  }

  private suspendedIterator(
    loop: ts.ForOfStatement, value: Expression, scope: Scope, after: string,
  ): Statement[] {
    const iterator = this.context.bindings.allocate('iterator')
    const step = this.context.bindings.allocate('iterator_next')
    const run = this.context.bindings.allocate('iterator_body')
    const close = this.context.bindings.allocate('iterator_close')
    const closeAfterThrow = this.context.bindings.allocate('iterator_close_on_throw')
    const pending = this.context.bindings.allocate('completion')
    const error = this.context.bindings.allocate('exception')
    const item = this.context.bindings.allocate('item')
    const iteration = this.context.bindings.allocate('iteration')
    const closeCall = call(member(name(iterator), 'Close'), [])
    const closeIterator: Statement = { kind: 'expression', expression: closeCall }
    const finishClose = (): Statement[] => [{ kind: 'return', value: name(pending) }]
    const rethrow = (): Statement[] => [{ kind: 'throw', value: name(error) }]
    this.context.suspension.continuationPhase(close, scope, (phase) => loop.awaitModifier
      ? this.context.suspension.awaitValue(closeCall, phase, finishClose)
      : [closeIterator, ...finishClose()], [{ name: pending }])
    this.context.suspension.continuationPhase(closeAfterThrow, scope, (phase) => loop.awaitModifier
      ? this.context.suspension.awaitValue(closeCall, phase, rethrow, rethrow)
      : [{ kind: 'try', body: [closeIterator], catch: { body: [] } }, ...rethrow()], [{ name: error }])
    const nextCall = call(member(name(iterator), 'Next'), [])
    const advance = (value: Expression): Statement[] => [
      { kind: 'if', test: call(name('ts_runtime_iteratorDone'), [value]), then: this.context.suspension.jump(after) },
      ...this.context.suspension.jump(run, [call(name('ts_runtime_iteratorValue'), [value])]),
    ]
    this.context.suspension.continuationPhase(step, scope, (phase) => loop.awaitModifier
      ? this.context.suspension.awaitValue(nextCall, phase, advance)
      : [{ kind: 'declaration', scope: phase.kind, name: iteration, value: nextCall }, ...advance(name(iteration))])
    const guarded: Scope = {
      ...scope, exceptionHandler: closeAfterThrow,
      cleanup: { callback: close, ...(scope.cleanup && { parent: scope.cleanup }) },
    }
    const bodyScope = this.context.suspension.suspensionJumpScope(guarded, loop, after, step, scope)
    const child = loop.statement
    this.context.suspension.continuationPhase(run, bodyScope, (phase) =>
      this.iterationBody(loop.initializer, child, name(item), phase, step), [{ name: item }])
    return [
      { kind: 'declaration', scope: scope.kind, name: iterator, value },
      ...this.context.suspension.jump(step),
    ]
  }

  private iterationBody(
    initializer: ts.ForInitializer, body: ts.Statement, value: Expression, scope: Scope, next: string,
  ): Statement[] {
    const statements = ts.isBlock(body) ? body.statements : [body]
    const finish = () => this.context.suspension.jump(next)
    if (ts.isVariableDeclarationList(initializer) && initializer.flags & ts.NodeFlags.Using) {
      const declaration = initializer.declarations[0]
      const async = (initializer.flags & ts.NodeFlags.AwaitUsing) === ts.NodeFlags.AwaitUsing
      if (!declaration || !ts.isIdentifier(declaration.name) || (async && !scope.asyncResult)) return unsupported(initializer)
      const binding = this.context.bindings.identifier(declaration.name)
      return this.context.suspension.resourceRegion(scope, async, (phase, stack, done) => [
        this.context.suspension.registerResource(declaration, binding, value, phase, stack, async),
        ...this.context.suspension.suspensionStatements(statements, phase, done),
      ], finish)
    }
    const execute = (phase: Scope) => this.context.suspension.suspensionStatements(statements, phase, finish)
    if (ts.isVariableDeclarationList(initializer)) {
      const [declaration] = initializer.declarations
      if (!declaration) return unsupported(initializer)
      return this.context.assignments.suspensionBinding(declaration.name, value, scope,
        !!(initializer.flags & ts.NodeFlags.BlockScoped), execute)
    }
    if (containsSuspension(initializer, this.context.suspension.suspensionKind(scope))) {
      return this.context.suspension.suspensionExpression(scope, (phase) => this.context.statements.iterationAssignment(initializer, value, phase),
        (result, phase) => [this.context.statements.expressionEffect(initializer, result, phase), ...execute(phase)])
    }
    return [...this.context.statements.iterationBinding(initializer, value, scope), ...execute(scope)]
  }
}
