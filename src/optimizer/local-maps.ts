import { sequenceRegion } from './numeric-region.js'
import { indexedMap } from './indexed-maps.js'
import { call, member, name, type Expression, type RuntimeFunction, type Statement } from '../ahk.js'
import { isCall, localAliases, references, type Allocator } from './analysis.js'

const reject = Symbol('unproved Map region')
const invoke = (helper: string, ...args: Expression[]) => call(name(helper), args)
const present = (id: string) => invoke('IsSet', name(id))
const floating = (id: string): Expression => ({ kind: 'binary', operator: 'is', left: name(id), right: name('Float') })

// Select a private representation only for a whole live range. The ordinary
// receiver stays available until every input and method guard has succeeded.
export function localMaps(nodes: Statement[], bindings: Allocator, runtime: Set<RuntimeFunction>) {
  const roots = nodes.flatMap((s, i) => s.kind === 'declaration' && s.scope !== 'static' &&
    isCall(s.value, 'ts_runtime_JSMap') && !s.value.args.length ? [{ id: s.name, i }] : [])
  if (!roots.length) return nodes
  const uses = references(nodes)
  const folded = new Set<number>()
  for (const { id, i } of roots) {
    const facts = localAliases(nodes, i, id, uses)
    if (!facts?.sites.length) continue
    const first = facts.sites[0]!, last = facts.sites.at(-1)!
    if (last - first + 1 !== facts.sites.length || facts.sites.some(j => folded.has(j))) continue
    const original = nodes.slice(first, last + 1)
    try {
      const indexed = original.length === 1 && indexedMap(original[0]!, facts.names, id, bindings)
      const candidate = indexed || specialize(original, facts.names, id, bindings)
      nodes[first] = candidate
      for (let j = first + 1; j <= last; j++) folded.add(j)
      runtime.add(indexed ? 'privateKeys' : 'integerKeys')
    } catch (error) {
      if (error !== reject) throw error
    }
  }
  return nodes.filter((_, i) => !folded.has(i))
}

function specialize(original: Statement[], aliases: Set<string>, root: string, bindings: Allocator): Statement {
  const storage = bindings.allocate('private_map')
  const inputs = new Set<string>(), sums = new Set<string>(), covered = new Set<string>()
  const methods = new Set<string>()
  const counters = new Set<string>()
  const local = name(storage)
  let reads = 0
  function argument(e: Expression, item: string, value: string): Expression {
    if (e.kind === 'number') return e
    if (e.kind === 'name' && e.text === item) return name(value)
    if (e.kind === 'group') return { ...e, value: argument(e.value, item, value) }
    if (e.kind === 'binary' && ['+', '-', '*'].includes(e.operator))
      return { ...e, left: argument(e.left, item, value), right: argument(e.right, item, value) }
    throw reject
  }
  function lower(node: Statement): Statement {
    if (node.kind === 'while') {
      const test = node.test, step = node.body.at(-1)
      if (test.kind !== 'binary' || test.operator !== '<' || test.left.kind !== 'name' || test.right.kind !== 'number' ||
          step?.kind !== 'assignment' || step.name !== test.left.text || step.operator !== '+' ||
          step.value.kind !== 'number' || step.value.value !== 1 || counters.has(step.name)) throw reject
      counters.add(step.name)
      covered.clear()
      const body = node.body.slice(0, -1).map(lower)
      covered.clear()
      return { ...node, body: [...body, step] }
    }
    if (node.kind === 'expression' && node.expression.kind === 'sequence') {
      const { first, last } = node.expression
      if (first.kind !== 'assign-value' || first.operator || first.value.kind !== 'name' || !aliases.has(first.value.text) ||
          last.kind !== 'call' || !isCall(last.callee, 'ts_runtime_mapClear') || last.args.length !== 1 ||
          last.args[0]?.kind !== 'name' || last.args[0].text !== first.name) throw reject
      covered.clear()
      methods.add('ts_runtime_mapClear')
      return { ...node, expression: call(member(local, 'Clear'), []) }
    }
    if (node.kind !== 'array-loop' || node.items.kind !== 'name' || !node.mapLoop || !node.array) throw reject
    const { itemName, valueName, mapLoop, items } = node
    inputs.add(items.text)
    for (const p of mapLoop.probes) {
      if (!aliases.has(p.receiver)) throw reject
      methods.add(p.helper)
    }
    const key = invoke('Integer', name(valueName))
    const body = mapLoop.body.map((s): Statement => {
      if (s.kind !== 'expression') throw reject
      const e = s.expression
      const source = s.source ? { source: s.source } : {}
      const store = e.kind === 'call' && e.callee.kind === 'member' && e.callee.property === 'Store' ? e.args :
        isCall(e, 'ts_runtime_privateMapSet') ? e.args.slice(1) : undefined
      if (store?.[0]?.kind === 'name' && store[0].text === itemName && store[1]) {
        covered.add(items.text)
        return { ...source, kind: 'indexed-assignment', target: { kind: 'indexed', object: local, index: key },
          value: argument(store[1], itemName, valueName) }
      }
      if (e.kind !== 'sequence' || e.first.kind !== 'assign-value' || e.first.value.kind !== 'name' ||
          e.last.kind !== 'assign-value' || e.first.value.text !== e.last.name || !covered.has(items.text)) throw reject
      const rhs = e.last.value
      if (rhs.kind !== 'sequence' || rhs.first.kind !== 'assign-value' || rhs.first.value.kind !== 'map-integer-read' ||
          rhs.last.kind !== 'conditional' || rhs.last.yes.kind !== 'binary' ||
          rhs.last.yes.left.kind !== 'name' || rhs.last.yes.left.text !== e.first.name) throw reject
      const operator = rhs.last.yes.operator
      if (operator !== '+' && operator !== '-' && operator !== '*') throw reject
      reads++
      sums.add(e.last.name)
      return { ...source, kind: 'assignment', operator, name: e.last.name, value: { kind: 'indexed', object: local, index: key } }
    })
    // The new enumeration variable is private. No second binding or JS read
    // is necessary after validating the entire source before the region.
    return { kind: 'array-loop', items, valueName, scope: node.scope, itemName: valueName, body,
      ...(node.source && { source: node.source }) }
  }
  const body = original.map(lower)
  if (!reads || [...sums, ...counters].some(id => aliases.has(id) || inputs.has(id)) ||
      [...counters].some(id => sums.has(id)) || [...inputs].some(id => aliases.has(id))) throw reject
  // For a single stable key sequence, equal keys yield equal values
  // after excluding -0. Only a complete pass establishes a definition.
  function forward(loop: Extract<Statement, { kind: 'while' }>): Statement | undefined {
    let definition: { value: Expression; parameter: string } | undefined
    const reduced: Statement[] = []
    for (const pass of loop.body.slice(0, -1)) {
      if (pass.kind === 'expression') {
        // lower() only admits clear() outside of enumeration.
        definition = undefined
        continue
      }
      if (pass.kind !== 'array-loop' || pass.array || !pass.body.length) return
      const last = pass.body.at(-1)!
      if (last.kind === 'indexed-assignment' && pass.body.every(s => s.kind === 'indexed-assignment')) {
        definition = { value: last.value, parameter: pass.valueName }
        continue
      }
      if (!definition) return
      const updates: Statement[] = []
      for (const s of pass.body) {
        if (s.kind !== 'assignment' || s.value.kind !== 'indexed') return
        updates.push({ ...s, value: argument(definition.value, definition.parameter, pass.valueName) })
      }
      reduced.push({ ...pass, simpleBinding: true, body: updates })
    }
    if (!reduced.length) return
    const result = { ...loop, body: [...reduced, loop.body.at(-1)!] }
    const batch = sequenceRegion(result, bindings)
    return batch ? { ...result, batch: { ...batch, fallback: reduced[0]! } } : result
  }
  const forwarded = inputs.size === 1 && body.length === 1 && body[0]?.kind === 'while' && forward(body[0])
  const checks = [present(root), ...[...aliases].filter(id => id !== root).flatMap(id =>
    [present(id), { kind: 'binary', operator: '==', left: name(id), right: name(root) } as Expression]), ...[...counters, ...sums].flatMap(id => [present(id), floating(id)]),
    ...[...inputs].flatMap(id => [present(id), invoke('ts_runtime_integerKeys', name(id), { kind: 'boolean', value: !!forwarded })]),
    ...[...methods].map(method => invoke(method, name(root), { kind: 'boolean', value: true }))]
  return { kind: 'if', test: checks.reduce<Expression>((left, right) => ({ kind: 'binary', operator: '&&', left, right }),
    { kind: 'boolean', value: true }),
    then: forwarded ? [forwarded] : [{ kind: 'assignment', name: storage, value: invoke('Map') }, ...body,
      { kind: 'assignment', name: storage, value: { kind: 'boolean', value: false } }],
    otherwise: original, ...(original[0]?.source && { source: original[0].source }) }
}
