import { call, name, type Expression, type Statement } from '../ahk.js'
import { mapResolvers } from '../keyed-collections.js'
import type { Allocator } from './analysis.js'

const unsupported = Symbol('observable loop operation')

// Prove the entire lowered body before hoisting any lookup. Reuse the original
// body for the first unsafe element and all remaining iterations.
export function mapLoop(body: readonly Statement[], item: string, bindings: Allocator, closed: boolean) {
  if (!body.length || body.length > 8) return
  const writes = new Set([item])
  const probes = new Map<string, { receiver: string; helper: string }>()
  let integerKey: string | undefined
  let flag: string | undefined
  const active = () => flag ??= bindings.allocate('map_linear')
  function scalar(value: Expression): Expression {
    switch (value.kind) {
      case 'name':
      case 'number':
      case 'boolean':
      case 'string': return value
      case 'group': return { ...value, value: scalar(value.value) }
      case 'binary':
        if (!['+', '-', '*'].includes(value.operator)) throw unsupported
        return { ...value, left: scalar(value.left), right: scalar(value.right) }
      default: throw unsupported
    }
  }
  function operation(value: Expression, receiver: string, temporary: string, used: boolean): Expression {
    if (value.kind !== 'call' || value.callee.kind !== 'call' || value.callee.callee.kind !== 'name') throw unsupported
    const helper = value.callee.callee.text
    const resolver = mapResolvers.find(entry => 'ts_runtime_' + entry.helper === helper)
    const [saved, ...args] = value.args
    const target = value.callee.args[0]
    if (!resolver || saved?.kind !== 'name' || target?.kind !== 'name' || saved.text !== target.text ||
        args.length !== resolver.arity) throw unsupported
    if (saved.text !== temporary) throw unsupported
    probes.set(helper + ':' + receiver, { receiver, helper })
    if (used && resolver.key === 'get' && args[0]?.kind === 'name' && args[0].text === item) {
      integerKey ??= bindings.allocate('map_index')
      return { kind: 'map-integer-read', receiver, key: integerKey, slot: bindings.allocate('map_slot') }
    }
    if (closed) return call(name('ts_runtime_privateMap' + resolver.helper.slice(3)), [name(receiver), ...args.map(scalar)])
    return call(name(resolver.method), [name(receiver), ...args.map(scalar)])
  }
  function result(value: Expression, used = true): Expression {
    if (value.kind === 'sequence' && value.first.kind === 'assign-value' &&
        !value.first.operator && value.first.value.kind === 'name') {
      writes.add(value.first.name)
      return operation(value.last, value.first.value.text, value.first.name, used)
    }
    throw unsupported
  }
  function update(value: Expression): Expression {
    if (value.kind !== 'call' || value.callee.kind !== 'name' || value.callee.text !== 'ts_runtime_arithmetic')
      return result(value)
    const [op, left, right] = value.args
    if (op?.kind !== 'string' || !['+', '-', '*'].includes(op.value) || left?.kind !== 'name' || !right) throw unsupported
    const lookup = result(right)
    const saved = bindings.allocate('map_result')
    const numeric = (operand: Expression): Expression =>
      ({ kind: 'binary', operator: 'is', left: operand, right: name('Float') })
    return { kind: 'sequence', first: { kind: 'assign-value', name: saved, value: lookup },
      last: { kind: 'conditional',
        test: { kind: 'binary', operator: '&&', left: numeric(left), right: numeric(name(saved)) },
        yes: { kind: 'binary', operator: op.value as '+' | '-' | '*', left, right: name(saved) },
        no: { kind: 'sequence', first: { kind: 'assign-value', name: active(), value: { kind: 'boolean', value: false } },
          last: call(value.callee, [op, left, name(saved)]) } } }
  }
  try {
    const fast: Statement[] = []
    for (const [i, statement] of body.entries()) {
      if (statement.kind === 'expression' && statement.expression.kind === 'sequence') {
        const { first, last } = statement.expression
        if (last.kind === 'assign-value' && !last.operator && first.kind === 'assign-value' &&
            !first.operator && first.value.kind === 'name' && i === body.length - 1) {
          writes.add(first.name)
          writes.add(last.name)
          fast.push({ ...statement, expression: { ...statement.expression, last: { ...last, value: update(last.value) } } })
        } else fast.push({ ...statement, expression: result(statement.expression, false) })
      } else if (statement.kind === 'assignment' && !statement.operator) {
        if (statement.name === item) return
        writes.add(statement.name)
        if (statement.value.kind === 'name') {
          fast.push(statement)
        } else if (i === body.length - 1) fast.push({ ...statement, value: update(statement.value) })
        else return
      } else return
    }
    if (!probes.size || [...probes.values()].some(p => writes.has(p.receiver))) return
    return { flag: active(), ...(integerKey && { integerKey }), probes: [...probes.values()], body: fast }
  } catch (error) {
    if (error !== unsupported) throw error
  }
}
