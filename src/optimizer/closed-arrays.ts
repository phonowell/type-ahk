import type { Expression, RuntimeFunction, Statement } from '../ahk.js'

// Replacing a root is safe only if no other root can bring its full
// implementation back through prototype installation or dynamic dispatch.
const compact = new Map<RuntimeFunction, RuntimeFunction>([
  ['arraySize', 'localSize'], ['arrayPush', 'localPush'], ['arrayGet', 'localGet'], ['arraySlice', 'localSlice'],
])
const leaves = new Set<RuntimeFunction>(['arrayWithHoles', 'undefined', 'null', 'snapshot'])
const unknown = Symbol('unproved array use')
type Allocation = { bound: number }

export function closeArrays(body: readonly Statement[], runtime: Set<RuntimeFunction>): void {
  const roots = [...runtime]
  if (!roots.some(r => compact.has(r)) || roots.some(r => !compact.has(r) && !leaves.has(r))) return
  let ranges = false
  const arrays = new Map<string, Allocation>()
  function scalar(value: Expression) {
    if (inspect(value)) throw unknown
  }
  function inspect(e: Expression): Allocation | undefined {
    switch (e.kind) {
      case 'name': return arrays.get(e.text)
      case 'number': case 'boolean': case 'string': return
      case 'group': return inspect(e.value)
      case 'array':
        e.elements.forEach(scalar)
        return { bound: e.elements.length }
      case 'unary': scalar(e.operand); return
      case 'binary': scalar(e.left); scalar(e.right); return
      case 'conditional': scalar(e.test); scalar(e.yes); scalar(e.no); return
      case 'call': {
        if (e.callee.kind !== 'name') throw unknown
        const method = e.callee.text
        const [first, ...args] = e.args
        if (first && ['ts_runtime_arrayPush', 'ts_runtime_arrayGet', 'ts_runtime_arraySize',
          'ts_runtime_arraySlice', 'ts_runtime_arrayWithHoles'].includes(method)) {
          const source = inspect(first)
          if (!source) throw unknown
          args.forEach(scalar)
          if (method === 'ts_runtime_arrayWithHoles') return source
          if (method === 'ts_runtime_arraySlice') {
            if (args.length > 2) throw unknown
            for (const arg of args) {
              const literal = arg.kind === 'unary' && arg.operator === '-' ? arg.operand : arg
              if (literal.kind !== 'number' || !Number.isSafeInteger(literal.value)) throw unknown
            }
            if (args.length) ranges = true
            return { bound: source.bound }
          }
          if (method === 'ts_runtime_arrayPush') {
            source.bound += args.length
            if (source.bound > 16777216) throw unknown
          }
          if (method === 'ts_runtime_arrayGet' && (args.length !== 1 || args[0]?.kind !== 'number')) throw unknown
          return
        }
        // Passing a container to any opaque function would expose it.
        e.args.forEach(scalar)
        return
      }
      default: throw unknown
    }
  }
  try {
    for (const s of body) {
      if (s.kind === 'declaration' && s.scope !== 'static') {
        const value = s.value && inspect(s.value)
        if (value) arrays.set(s.name, value)
      } else if (s.kind === 'expression') inspect(s.expression)
      else throw unknown
    }
  } catch (error) {
    if (error === unknown) return
    throw error
  }
  for (const root of roots) {
    const replacement = compact.get(root)
    if (!replacement) continue
    runtime.delete(root)
    runtime.add(ranges && replacement === 'localSlice' ? 'localRange' : replacement)
  }
}
