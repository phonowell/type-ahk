import { call, member, name, type Expression, type Statement } from '../ahk.js'
import { isCall, type Allocator } from './analysis.js'

const reject = Symbol('unproved indexed access')
const num = (value: number): Expression => ({ kind: 'number', value })
const invoke = (id: string, ...args: Expression[]) => call(name(id), args)
const present = (id: string) => invoke('IsSet', name(id))

// Each fill establishes a prefix of *positions*, not a count of distinct
// keys. The same source and a covered index guarantee a hit even with
// duplicates. Any deletion may invalidate every source via equal keys.
export function indexedMap(node: Statement, aliases: Set<string>, root: string, bindings: Allocator): Statement | undefined {
  if (node.kind !== 'while' || !node.body.some(s => s.kind === 'while')) return
  const storage = bindings.allocate('indexed_map'), local = name(storage)
  const arrays = new Map<string, { keys: string; length: number }>()
  const covered = new Map<string, number>()
  const counters = new Set<string>(), sums = new Set<string>(), methods = new Set<string>()
  type Range = { index: string; limit: number; stride: number }
  const guard = (id: string): Expression => ({ kind: 'binary', operator: 'is', left: name(id), right: name('Float') })
  let reads = 0, size = false
  function range(loop: Extract<Statement, { kind: 'while' }>): Range {
    const test = loop.test, step = loop.body.at(-1)
    if (test.kind !== 'binary' || test.operator !== '<' || test.left.kind !== 'name' ||
        test.right.kind !== 'number' || !Number.isSafeInteger(test.right.value) || test.right.value <= 0 ||
        step?.kind !== 'assignment' || step.name !== test.left.text || step.operator !== '+' ||
        step.value.kind !== 'number' || !Number.isSafeInteger(step.value.value) || step.value.value < 1 ||
        counters.has(step.name)) throw reject
    counters.add(step.name)
    return { index: step.name, limit: test.right.value, stride: step.value.value }
  }
  function operation(e: Expression, used: boolean, r?: Range): Expression {
    if (e.kind !== 'sequence' || e.first.kind !== 'assign-value' || e.first.operator ||
        e.first.value.kind !== 'name' || !aliases.has(e.first.value.text) ||
        e.last.kind !== 'call' || e.last.callee.kind !== 'call' || e.last.callee.callee.kind !== 'name') throw reject
    const [saved, arg, value] = e.last.args, target = e.last.callee.args[0]
    if (target?.kind !== 'name' || saved?.kind !== 'name' || target.text !== e.first.name ||
        saved.text !== target.text || e.last.callee.args.length !== 1) throw reject
    const helper = e.last.callee.callee.text
    methods.add(helper)
    if (!used && helper === 'ts_runtime_mapClear' && !arg && !r) {
      covered.clear()
      return call(member(local, 'Clear'), [])
    }
    if (!r || !isCall(arg, 'ts_runtime_arrayGet') || arg.args.length !== 2 ||
        arg.args[0]?.kind !== 'name' || arg.args[1]?.kind !== 'name' || arg.args[1].text !== r.index) throw reject
    const source = arg.args[0].text
    const input = arrays.get(source) ?? { keys: bindings.allocate('normalized_keys'), length: 0 }
    input.length = Math.max(input.length, r.limit)
    arrays.set(source, input)
    const key: Expression = { kind: 'indexed', object: name(input.keys), index: r.stride === 1 ? name('A_Index') : invoke('Integer', {
      kind: 'binary', operator: '+', left: name(r.index), right: num(1),
    }) }
    const slot = { kind: 'indexed', object: local, index: key } as const
    if (!used && helper === 'ts_runtime_mapSet' && e.last.args.length === 3 && value?.kind === 'number') {
      if (r.stride === 1) covered.set(source, Math.max(covered.get(source) ?? 0, r.limit))
      return { kind: 'indexed-write', target: slot, value }
    }
    if (e.last.args.length !== 2) throw reject
    if (used && helper === 'ts_runtime_mapGet' && (covered.get(source) ?? 0) >= r.limit) {
      reads++
      return slot
    }
    if (!used && helper === 'ts_runtime_mapDelete') {
      covered.clear()
      return invoke('ts_runtime_privateDelete', local, key)
    }
    throw reject
  }
  function read(e: Expression, r?: Range): Expression {
    if (e.kind === 'binary' && ['+', '-', '*'].includes(e.operator))
      return { ...e, left: read(e.left, r), right: read(e.right, r) }
    if (e.kind === 'number') return e
    if (isCall(e, 'ts_runtime_dynamicRead') && e.args.length === 2 && e.args[0]?.kind === 'name' &&
        aliases.has(e.args[0].text) && e.args[1]?.kind === 'string' && e.args[1].value === 'size') {
      size = true
      return invoke('Float', member(local, 'Count'))
    }
    return operation(e, true, r)
  }
  function lower(s: Statement, r?: Range): Statement {
    if (s.kind !== 'expression' || s.expression.kind !== 'sequence') throw reject
    const { first, last } = s.expression
    if (last.kind !== 'assign-value') {
      const expression = operation(s.expression, false, r)
      if (expression.kind === 'indexed-write') return { kind: 'indexed-assignment', target: expression.target,
        value: expression.value, ...(s.source && { source: s.source }) }
      return { ...s, expression }
    }
    if (first.kind !== 'assign-value' || first.operator || last.operator || first.value.kind !== 'name' ||
        first.value.text !== last.name || !isCall(last.value, 'ts_runtime_arithmetic') || last.value.args.length !== 3) throw reject
    const [op, left, right] = last.value.args
    if (op?.kind !== 'string' || (op.value !== '+' && op.value !== '-' && op.value !== '*') ||
        left?.kind !== 'name' || left.text !== first.name || !right) throw reject
    sums.add(last.name)
    return { kind: 'assignment', name: last.name, operator: op.value, value: read(right, r),
      ...(s.source && { source: s.source }) }
  }
  try {
    const outer = range(node)
    const body: Statement[] = []
    for (let i = 0; i < node.body.length - 1; i++) {
      const s = node.body[i]!
      if (s.kind !== 'declaration') {
        body.push(lower(s))
        continue
      }
      const loop = node.body[++i]
      if (s.scope === 'static' || s.value?.kind !== 'number' || s.value.value !== 0 || loop?.kind !== 'while') throw reject
      const r = range(loop)
      if (s.name !== r.index) throw reject
      const ops = loop.body.slice(0, -1)
      // A partial delete on one pass must not invalidate a later
      // iteration's read. Keep deletion loops separate from lookups.
      const before = reads
      const lowered = ops.map(op => lower(op, r))
      if (reads > before && methods.has('ts_runtime_mapDelete')) throw reject
      // The only permitted use of the counter in the body is as an
      // index. A_Index already addresses the corresponding one-based slot.
      if (r.stride === 1) {
        body.push(s, { kind: 'counted-loop', count: r.limit, body: lowered,
          ...(loop.source && { source: loop.source }) }, { kind: 'assignment', name: s.name, value: num(r.limit) })
      } else body.push(s, { ...loop, body: [...lowered, loop.body.at(-1)!] })
    }
    if (!reads || [...sums, ...counters].some(id => aliases.has(id) || arrays.has(id)) ||
        [...counters].some(id => sums.has(id)) || [...arrays.keys()].some(id => aliases.has(id))) return
    const checks: Expression[] = [present(root), present(outer.index), guard(outer.index),
      ...[...sums].flatMap(id => [present(id), guard(id)])]
    for (const id of aliases) if (id !== root) checks.push(present(id),
      { kind: 'binary', operator: '==', left: name(id), right: name(root) })
    for (const method of methods) checks.push(invoke(method, name(root), { kind: 'boolean', value: true }))
    if (size) checks.push(invoke('ts_runtime_privateSize'))
    const release: Statement[] = []
    for (const [id, { keys, length }] of arrays) {
      checks.push(present(id), { kind: 'assign-value', name: keys, value: invoke('ts_runtime_privateKeys', name(id), num(length)) })
      release.push({ kind: 'assignment', name: keys, value: num(0) })
    }
    const passes = (outer.limit / outer.stride >= 3 && replayOperands(node, body, sums, bindings)) ||
      [{ ...node, body: [...body, node.body.at(-1)!] }]
    return { kind: 'if', test: checks.reduce((left, right): Expression => ({ kind: 'binary', operator: '&&', left, right })),
      then: [{ kind: 'assignment', name: storage, value: invoke('Map') },
        ...passes, { kind: 'assignment', name: storage, value: num(0) }, ...release],
      otherwise: [...release, node], ...(node.source && { source: node.source }) }
  } catch (error) {
    if (error !== reject) throw error
  }
}

// After a leading clear the guarded private operations produce identical
// operands each pass. Record operands, never partial sums (rounding matters).
function replayOperands(loop: Extract<Statement, { kind: 'while' }>, body: Statement[],
  sums: Set<string>, bindings: Allocator): Statement[] | undefined {
  const first = body[0]
  if (first?.kind !== 'expression' || first.expression.kind !== 'call' ||
      first.expression.callee.kind !== 'member' || first.expression.callee.property !== 'Clear') return
  const setup: Statement[] = [], replay: Statement[] = [], cleanup: Statement[] = []
  let slots = 0
  function capture(s: Statement, count?: number): Statement[] {
    if (s.kind !== 'assignment' || !sums.has(s.name)) return [s]
    slots += count ?? 1
    const id = bindings.allocate('map_operand')
    cleanup.push({ kind: 'assignment', name: id, value: num(0) })
    if (count === undefined) {
      replay.push({ ...s, value: name(id) })
      return [{ kind: 'assignment', name: id, value: s.value }, { ...s, value: name(id) }]
    }
    setup.push({ kind: 'assignment', name: id, value: { kind: 'array', elements: [] } })
    const read = { ...s, value: { kind: 'indexed', object: name(id), index: name('A_Index') } } as const
    replay.push({ kind: 'counted-loop', count, body: [read] })
    return [{ kind: 'expression', expression: call(member(name(id), 'Push'), [s.value]) }, read]
  }
  const record: Statement[] = []
  for (const s of body) {
    if (s.kind === 'counted-loop' || s.kind === 'while') {
      const updates = s.body.filter(op => op.kind === 'assignment' && sums.has(op.name))
      if (!updates.length) record.push(s)
      else {
        if (s.kind !== 'counted-loop' || updates.length !== 1) return
        record.push({ ...s, body: s.body.flatMap(op => capture(op, s.count)) })
      }
    } else record.push(...capture(s))
  }
  if (!slots || slots > 65536) return
  const step = loop.body.at(-1)!
  return [{ kind: 'if', test: loop.test, then: [...setup, ...record, step,
    { ...loop, body: [...replay, step] }, ...cleanup] }]
}
