import { call, name, type Expression, type FunctionDeclaration, type RuntimeFunction, type Statement } from '../ahk.js'
import { isCall, type Allocator } from './analysis.js'

type Loop = Extract<Statement, { kind: 'while' }>
const invoke = (id: string, arg: string) => call(name(id), [name(arg)])

// Only numeric expressions can be moved. External names are checked once
// at entry, after removing every binding changed by the loop.
function numeric(e: Expression, inputs: readonly string[], external?: Set<string>): boolean {
  switch (e.kind) {
    case 'number': return true
    case 'group': return numeric(e.value, inputs, external)
    case 'name':
      if (inputs.includes(e.text)) return true
      if (!external) return false
      external.add(e.text)
      return true
    case 'unary': return e.operator === '-' && numeric(e.operand, inputs, external)
    case 'binary': return ['+', '-', '*'].includes(e.operator) &&
      numeric(e.left, inputs, external) && numeric(e.right, inputs, external)
    default: return false
  }
}

function privateEffects(fn: FunctionDeclaration, external: Set<string>) {
  const plan = fn.liveMap
  if (!plan?.prefix || !numeric(plan.value, plan.inputs.slice(0, 1))) return false
  const source = plan.inputs[2]
  // prefix proves each condition is a comparison of index and literal.
  return fn.body.every(s => s.kind === 'if' && !s.otherwise && s.then.every(op => {
    if (op.kind !== 'expression' || op.expression.kind !== 'call') return false
    const e = op.expression
    if (e.callee.kind !== 'name') return false
    const [receiver, key, value] = e.args
    if (receiver?.kind !== 'name' || receiver.text !== source) return false
    const scalar = (arg: Expression) => numeric(arg, plan.inputs.slice(0, 2), external)
    if (e.callee.text === 'ts_runtime_arrayPush') return e.args.slice(1).every(scalar)
    if (key?.kind !== 'number' || !Number.isSafeInteger(key.value) || key.value < 0 || key.value >= 16777216) return false
    return (e.callee.text === 'ts_runtime_arraySet' && e.args.length === 3 && !!value && scalar(value)) ||
      (e.callee.text === 'ts_runtime_dynamicDelete' && e.args.length === 2)
  }))
}

export function invariantArray(loop: Loop, functions: ReadonlyMap<string, FunctionDeclaration>,
  bindings: Allocator, runtime: Set<RuntimeFunction>): Statement | undefined {
  const { test, body } = loop
  const step = body.at(-1), update = body.at(-2)
  if (body.length < 2 || test.kind !== 'binary' || test.operator !== '<' || test.left.kind !== 'name' ||
      test.right.kind !== 'number' || !Number.isSafeInteger(test.right.value) || test.right.value < 3 ||
      step?.kind !== 'assignment' || step.name !== test.left.text || step.operator !== '+' ||
      step.value.kind !== 'number' || step.value.value !== 1 ||
      update?.kind !== 'expression' || update.expression.kind !== 'sequence') return
  const { first, last } = update.expression
  if (first.kind !== 'assign-value' || first.operator || first.value.kind !== 'name' ||
      last.kind !== 'assign-value' || last.operator || first.value.text !== last.name ||
      last.name === step.name || !isCall(last.value, 'ts_runtime_arithmetic') || last.value.args.length !== 3) return
  const [op, previous, result] = last.value.args
  if (op?.kind !== 'string' || !['+', '-', '*'].includes(op.value) ||
      previous?.kind !== 'name' || previous.text !== first.name || !result) return

  const sources = new Set<string>(), privateArrays = new Set<string>(), external = new Set<string>()
  function chain(e: Expression, reduce: boolean): boolean {
    if (e.kind !== 'call' || e.callee.kind !== 'name') return false
    const [receiver, seed] = e.args
    if (!receiver || e.args.length !== (reduce ? 2 : 1) || (reduce && seed?.kind !== 'number')) return false
    const fresh = receiver.kind === 'name' ? privateArrays.has(receiver.text) : chain(receiver, false)
    if (!fresh) {
      if (receiver.kind !== 'name') return false
      sources.add(receiver.text)
    }
    if (e.callee.text === 'ts_runtime_arraySlice') return !reduce
    const fn = functions.get(e.callee.text)
    if (!fn || fn.arrayPipeline) return false
    if (fn.liveMap) return fresh && !reduce && privateEffects(fn, external)
    const k = fn.arrayKernel
    if (!k || (k.method === 'reduce') !== reduce) return false
    if (k.method === 'filter') return k.value.kind === 'binary' && ['==', '<', '<=', '>', '>='].includes(k.value.operator) &&
      numeric(k.value.left, k.inputs) && numeric(k.value.right, k.inputs)
    return numeric(k.value, k.inputs)
  }
  const setup = body.slice(0, -2)
  for (const s of setup) {
    if (s.kind !== 'declaration' || s.scope === 'static' || !s.value || !chain(s.value, false)) return
    privateArrays.add(s.name)
  }
  if (!chain(result, true)) return
  const written = new Set([step.name, last.name, first.name, ...privateArrays])
  if ([...external, ...sources].some(id => written.has(id))) return
  const checks: Expression[] = []
  for (const id of [step.name, last.name, ...external]) {
    checks.push(invoke('IsSet', id), { kind: 'binary', operator: 'is', left: name(id), right: name('Float') })
  }
  checks.push({ kind: 'binary', operator: '==', left: name(step.name), right: { kind: 'number', value: 0 } })
  for (const id of sources) checks.push(invoke('IsSet', id), invoke('ts_runtime_invariantNumbers', id))
  const cached = bindings.allocate('array_operand')
  runtime.add('invariantNumbers')
  const use: Statement = { ...update, expression: { ...update.expression, last: { ...last, value: {
    ...last.value, args: [op, previous, name(cached)],
  } } } }
  return { kind: 'if', test: checks.reduce((left, right): Expression => ({ kind: 'binary', operator: '&&', left, right })),
    then: [...setup, { kind: 'assignment', name: cached, value: result, ...(update.source && { source: update.source }) },
      { ...loop, body: [use, step] }], otherwise: [loop], ...(loop.source && { source: loop.source }) }
}
