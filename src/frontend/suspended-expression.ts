import { name } from '../ahk.js'
import type { Expression, IndexedValue, MemberValue, Statement } from '../ahk.js'
import type { SourcePosition } from '../diagnostic.js'
import type { SuspensionExpression } from './suspension.js'

type Resume<Scope> = (value: Expression, scope: Scope) => Statement[]

export type SuspensionSite = { kind: 'suspend'; node: SuspensionExpression; operand: Expression }
  | { kind: 'iterator'; source: SourcePosition; cursor: string; operand: Expression; body: Expression }

interface Evaluator<Scope> {
  allocate(label: string): string
  suspend(node: SuspensionExpression, operand: Expression, scope: Scope, resume: Resume<Scope>): Statement[]
  iterate(
    site: Extract<SuspensionSite, { kind: 'iterator' }>, operand: Expression, scope: Scope,
    body: (guarded: Scope, finish: Resume<Scope>) => Statement[], resume: Resume<Scope>,
  ): Statement[]
  join(scope: Scope, resume: Resume<Scope>): (value: Expression) => Statement[]
}

export function evaluateSuspended<Scope>(
  expression: Expression, scope: Scope, sites: ReadonlyMap<Expression, SuspensionSite>,
  evaluator: Evaluator<Scope>, resume: Resume<Scope>,
): Statement[] {
  const pending = new WeakMap<Expression, boolean>()
  const suspends = (expression: Expression): boolean => {
    const cached = pending.get(expression)
    if (cached !== undefined) return cached
    const found = sites.has(expression) || operands(expression)?.values.some(suspends) === true
    pending.set(expression, found)
    return found
  }

  const evaluate = (expression: Expression, scope: Scope, resume: Resume<Scope>): Statement[] => {
    if (!suspends(expression)) return resume(expression, scope)
    const site = sites.get(expression)
    if (site) {
      return evaluate(site.operand, scope, (operand, current) => {
        if (site.kind === 'suspend') return evaluator.suspend(site.node, operand, current, resume)
        return evaluator.iterate(site, operand, current, (guarded, finish) =>
          evaluate(site.body, guarded, finish), resume)
      })
    }
    if (expression.kind === 'conditional' && (suspends(expression.yes) || suspends(expression.no))) {
      return branch(expression.test, expression.yes, expression.no, scope, resume)
    }
    if (expression.kind === 'binary' && suspends(expression.right)) {
      if (expression.operator === '&&') {
        return branch(expression.left, expression.right, { kind: 'boolean', value: false }, scope, resume)
      }
      if (expression.operator === '||') {
        return branch(expression.left, { kind: 'boolean', value: true }, expression.right, scope, resume)
      }
    }
    if (expression.kind === 'sequence') {
      return evaluate(expression.first, scope, (value, current) => [
        { kind: 'declaration', scope: 'local', name: evaluator.allocate('discard'), value },
        ...evaluate(expression.last, current, resume),
      ])
    }
    const { values, rebuild } = operands(expression)!
    let last = values.length - 1
    while (!suspends(values[last]!)) last--
    const advance = (index: number, valuesSoFar: readonly Expression[], current: Scope): Statement[] => {
      if (index > last) return resume(rebuild([...valuesSoFar, ...values.slice(index)]), current)
      return evaluate(values[index]!, current, (value, resumed) => {
        if (index === last || isConstant(value)) return advance(index + 1, [...valuesSoFar, value], resumed)
        const local = evaluator.allocate('operand')
        return [
          { kind: 'declaration', scope: 'local', name: local, value },
          ...advance(index + 1, [...valuesSoFar, name(local)], resumed),
        ]
      })
    }
    return advance(0, [], scope)
  }

  const branch = (
    test: Expression, yes: Expression, no: Expression, scope: Scope, resume: Resume<Scope>,
  ) => evaluate(test, scope, (condition, current) => {
    const join = evaluator.join(current, resume)
    return [{
      kind: 'if', test: condition,
      then: evaluate(yes, current, join), otherwise: evaluate(no, current, join),
    }]
  })

  return evaluate(expression, scope, resume)
}

function isConstant(value: Expression): boolean {
  return value.kind === 'number' || value.kind === 'string' || value.kind === 'boolean' ||
    (value.kind === 'name' && value.text === 'super')
}

interface Operands {
  values: Expression[]
  rebuild(values: readonly Expression[]): Expression
}

function operands(expression: Expression): Operands | undefined {
  switch (expression.kind) {
    case 'unary':
      return { values: [expression.operand], rebuild: ([operand]) => ({ ...expression, operand: operand! }) }
    case 'group': case 'spread': case 'assign-value':
      return { values: [expression.value], rebuild: ([value]) => ({ ...expression, value: value! }) }
    case 'binary':
      return {
        values: [expression.left, expression.right],
        rebuild: ([left, right]) => ({ ...expression, left: left!, right: right! }),
      }
    case 'sequence':
      return {
        values: [expression.first, expression.last],
        rebuild: ([first, last]) => ({ ...expression, first: first!, last: last! }),
      }
    case 'conditional':
      return {
        values: [expression.test, expression.yes, expression.no],
        rebuild: ([test, yes, no]) => ({ ...expression, test: test!, yes: yes!, no: no! }),
      }
    case 'member':
      return { values: [expression.object], rebuild: ([object]) => ({ ...expression, object: object! }) }
    case 'indexed':
      return {
        values: [expression.object, expression.index],
        rebuild: ([object, index]) => ({ ...expression, object: object!, index: index! }),
      }
    case 'member-write': {
      const target = expression.target
      return {
        values: [target.object, expression.value],
        rebuild: ([object, value]) => ({ ...expression, target: { ...target, object: object! }, value: value! }),
      }
    }
    case 'indexed-write': {
      const target = expression.target
      return {
        values: [target.object, target.index, expression.value],
        rebuild: ([object, index, value]) => ({
          ...expression, target: { ...target, object: object!, index: index! }, value: value!,
        }),
      }
    }
    case 'array':
      return { values: [...expression.elements], rebuild: (elements) => ({ ...expression, elements }) }
    case 'record':
      return {
        values: expression.fields.map(({ value }) => value),
        rebuild: (values) => ({
          ...expression, fields: expression.fields.map((field, index) => ({ ...field, value: values[index]! })),
        }),
      }
    case 'call': {
      const callee = expression.callee
      const args = expression.args.map((arg) => arg.kind === 'spread' ? arg.value : arg)
      return {
        values: [callee.kind === 'member' ? callee.object : callee, ...args],
        rebuild: ([target, ...values]) => ({
          kind: 'call',
          callee: callee.kind === 'member' ? { ...callee, object: target! } : target!,
          args: values.map((value, index) => expression.args[index]!.kind === 'spread' ? { kind: 'spread', value } : value),
        }),
      }
    }
  }
}
