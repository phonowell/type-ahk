import { arrayPrototypeMethods } from '../array-methods.js'
import type { CollectionPlan, Expression, FunctionDeclaration, Statement } from '../ahk.js'
import { isCall } from './analysis.js'

type Shape = 'scalar' | 'array' | 'map'
const open = Symbol('open collection')
const scalarCalls = new Set(['Float', 'Integer', 'IsSet', 'ts_runtime_undefined', 'ts_runtime_null',
  'ts_runtime_toNumeric', 'ts_runtime_stepNumeric', 'ts_runtime_numberRemainder', 'ts_runtime_numberConstant',
  'ts_runtime_stringConvert', 'ts_runtime_snapshot', 'ts_runtime_strictEqual', 'ts_runtime_truthy'])

// Names and implementations share the prototype registry. Only operations
// whose full observable effects are covered by the storage protocol qualify.
const arrayResults = new Map<string, Shape>([
  ['push', 'scalar'], ['pop', 'scalar'], ['shift', 'scalar'], ['unshift', 'scalar'], ['reverse', 'array'],
  ['includes', 'scalar'], ['indexOf', 'scalar'], ['lastIndexOf', 'scalar'], ['at', 'scalar'], ['join', 'scalar'],
])
const direct = new Map([...arrayResults].map(([key, shape]) => [arrayPrototypeMethods[key]!, shape]))
const mapArities = new Map([['has', 1], ['get', 1], ['delete', 1], ['clear', 0], ['set', 2]])

// This pass sees the original lowered bindings, before speculative branches
// introduce storage objects. Reject unknown operations rather than trying
// to recognize every way a prototype or collection could escape.
export function closedCollections(body: readonly Statement[]): CollectionPlan | false {
  const methods = new Map<string, 'array' | 'map'>()
  let readsSize = false
  const keys = new Map<string, Set<string>>()
  const writes = new Set<string>()
  function literals(e: Expression): Set<string> | undefined {
    if (e.kind === 'string') return new Set([e.value])
    if (e.kind === 'name') return keys.get(e.text)
    if (e.kind === 'group') return literals(e.value)
    if (e.kind !== 'conditional') return
    const yes = literals(e.yes), no = literals(e.no)
    if (yes && no) return new Set([...yes, ...no])
  }
  function write(name: string) {
    writes.add(name)
    if (keys.has(name)) throw open
  }
  function dispatch(read: Extract<Expression, { kind: 'call' }>, args: readonly Expression[]): Shape {
    const [receiver, key] = read.args
    if (receiver?.kind !== 'name' || args[0]?.kind !== 'name' || args[0].text !== receiver.text || !key) throw open
    const shape = inspect(receiver)
    scalar(key)
    const choices = literals(key)
    if (!choices) throw open
    args.slice(1).forEach(scalar)
    let result: Shape | undefined
    for (const choice of choices) {
      let current: Shape | undefined
      if (shape === 'array') {
        current = arrayResults.get(choice)
      } else if (shape === 'map') {
        if (mapArities.get(choice) !== args.length - 1) throw open
        current = choice === 'set' ? 'map' : 'scalar'
      } else throw open
      if (!current || (result && current !== result)) throw open
      if (methods.has(choice) && methods.get(choice) !== shape) throw open
      methods.set(choice, shape)
      result = current
    }
    if (!result) throw open
    return result
  }
  const bindings = new Map<string, Shape>([['Float', 'scalar'], ['A_Index', 'scalar']])
  const callbacks = new Map<string, FunctionDeclaration>()
  const bound = new Set<string>()
  const indices = new Set<string>()
  let wide = false, enumerates = false
  function requireShape(e: Expression | undefined, expected: Shape) {
    if (!e || inspect(e) !== expected) throw open
  }
  function scalar(e: Expression) { requireShape(e, 'scalar') }
  function bind(id: string, shape: Shape) {
    if (bindings.has(id) && bindings.get(id) !== shape) throw open
    bindings.set(id, shape)
    return shape
  }
  function index(e: Expression | undefined) {
    if (e?.kind === 'number' && Number.isSafeInteger(e.value) && e.value >= 0 && e.value < 16777216) return
    if (e?.kind !== 'name' || !indices.has(e.text)) throw open
  }
  function inspect(e: Expression): Shape {
    switch (e.kind) {
      case 'name': {
        const shape = bindings.get(e.text)
        if (!shape) throw open
        return shape
      }
      case 'number': case 'boolean': case 'string': return 'scalar'
      case 'array': e.elements.forEach(scalar); return 'array'
      case 'group': return inspect(e.value)
      case 'unary': scalar(e.operand); return 'scalar'
      case 'binary': scalar(e.left); scalar(e.right); return 'scalar'
      case 'conditional': scalar(e.test); scalar(e.yes); scalar(e.no); return 'scalar'
      case 'sequence': inspect(e.first); return inspect(e.last)
      case 'assign-value':
        write(e.name)
        if (indices.has(e.name)) throw open
        return bind(e.name, inspect(e.value))
      case 'call': break
      default: throw open
    }
    const [first, second, third] = e.args
    if (e.callee.kind === 'group' && isCall(e.callee.value, 'ts_runtime_mathMethod')) {
      const key = e.callee.value.args[0]
      if (key?.kind !== 'string' || key.value !== 'random' || e.args.length) throw open
      return 'scalar'
    }
    if (e.callee.kind === 'call' && e.callee.callee.kind === 'name') {
      const method = e.callee.callee.text
      if (!['ts_runtime_mapSet', 'ts_runtime_mapGet', 'ts_runtime_mapClear', 'ts_runtime_mapDelete', 'ts_runtime_mapHas'].includes(method)) throw open
      requireShape(e.callee.args[0], 'map')
      requireShape(first, 'map')
      e.args.slice(1).forEach(scalar)
      return method === 'ts_runtime_mapSet' ? 'map' : 'scalar'
    }
    if (e.callee.kind !== 'name') throw open
    const id = e.callee.text
    if (id === 'ts_runtime_dynamicInvoke' && isCall(first, 'ts_runtime_dynamicRead')) return dispatch(first, e.args.slice(1))
    if (e.scalarHost || scalarCalls.has(id)) { e.args.forEach(scalar); return 'scalar' }
    if (id === 'ts_runtime_arithmetic' && first?.kind === 'string' && ['+', '-', '*', '/', '%', '**'].includes(first.value)) {
      e.args.forEach(scalar)
      return 'scalar'
    }
    if (id === 'ts_runtime_JSMap' && !first) return 'map'
    if (id === 'ts_runtime_dynamicRead' && second?.kind === 'string' && second.value === 'size') {
      requireShape(first, 'map')
      readsSize = true
      return 'scalar'
    }
    if (id === 'ts_runtime_arrayCreate' && first && !second) {
      scalar(first)
      if (first.kind !== 'number' || first.value > 16777216) wide = true
      return 'array'
    }
    requireShape(first, 'array')
    const shape = direct.get(id)
    if (shape) {
      e.args.slice(1).forEach(scalar)
      return shape
    }
    const callback = callbacks.get(id)
    if (callback?.arrayKernel || callback?.liveMap) {
      e.args.slice(1).forEach(scalar)
      return callback.arrayKernel?.method === 'reduce' ? 'scalar' : 'array'
    }
    switch (id) {
      case 'ts_runtime_arraySize': return 'scalar'
      case 'ts_runtime_arraySlice': if (second) throw open; return 'array'
      case 'ts_runtime_arrayWithHoles': e.args.slice(1).forEach(scalar); return 'array'
      case 'ts_runtime_arrayGet': case 'ts_runtime_dynamicDelete': index(second); return 'scalar'
      case 'ts_runtime_arraySet': index(second); requireShape(third, 'scalar'); return 'scalar'
      case 'ts_runtime_arrayMap': {
        if (third || !isCall(second, 'ts_runtime_functionSource') || second.args[0]?.kind !== 'bind') throw open
        const fn = callbacks.get(second.args[0].name)
        if (!fn || fn.rest || fn.parameters.length !== 1 || fn.body.length !== 2 || fn.globals.length) throw open
        const result = fn.body[1]
        if (result?.kind !== 'return' || !isCall(result.value, 'ts_runtime_stringConvert') ||
            result.value.args[0]?.kind !== 'name' || result.value.args[0].text !== fn.parameters[0]?.name) throw open
        bound.add(fn.name)
        return 'array'
      }
      default: throw open
    }
  }
  function walk(nodes: readonly Statement[]) {
    for (const [i, s] of nodes.entries()) {
      switch (s.kind) {
        case 'declaration':
          if (!s.value || s.scope === 'static') throw open
          bind(s.name, inspect(s.value))
          const choices = literals(s.value)
          if (choices && !writes.has(s.name)) keys.set(s.name, choices)
          break
        case 'expression': inspect(s.expression); break
        case 'assignment':
          write(s.name)
          if (indices.has(s.name)) throw open
          requireShape(s.value, 'scalar')
          bind(s.name, 'scalar')
          break
        case 'if': scalar(s.test); walk(s.then); walk(s.otherwise ?? []); break
        case 'while': {
          scalar(s.test)
          const t = s.test
          const init = nodes[i - 1], step = s.body.at(-1)
          const counter = t.kind === 'binary' && t.operator === '<' && t.left.kind === 'name' &&
            init?.kind === 'declaration' && init.name === t.left.text && init.value?.kind === 'number' &&
            Number.isSafeInteger(init.value.value) && init.value.value >= 0 && step?.kind === 'assignment' &&
            step.name === init.name && (t.right.kind === 'name' ||
              (t.right.kind === 'number' && t.right.value <= 16777216)) ? init.name : undefined
          if (counter && step?.kind === 'assignment' && t.kind === 'binary') {
            let increment = step.value
            if (increment.kind === 'conditional') {
              const { test } = increment
              if (test.kind !== 'binary' || test.operator !== 'is' || test.left.kind !== 'name' ||
                  test.left.text !== counter || test.right.kind !== 'name' || test.right.text !== 'Float') throw open
              increment = increment.yes
            }
            const positive = step.operator === '+' ? increment :
              increment.kind === 'binary' && increment.operator === '+' && increment.left.kind === 'name' &&
              increment.left.text === counter ? increment.right : undefined
            if (positive?.kind === 'number' && Number.isSafeInteger(positive.value) && positive.value > 0) {
              indices.add(counter)
              if (t.right.kind === 'name') wide = true
            }
          }
          walk(s.body.slice(0, -1))
          if (counter) indices.delete(counter)
          if (step) walk([step])
          break
        }
        case 'array-loop':
          enumerates = true
          if (!s.simpleBinding || !s.array) throw open
          requireShape(s.items, 'array')
          bind(s.itemName, 'scalar')
          bind(s.valueName, 'scalar')
          walk(s.body)
          break
        case 'counted-loop': if (s.counter) bind(s.counter, 'scalar'); walk(s.body); break
        default: throw open
      }
    }
  }
  try {
    for (const s of body) if (s.kind === 'function') callbacks.set(s.name, s)
    walk(body.filter(s => s.kind !== 'function'))
    for (const fn of callbacks.values()) {
      if (fn.liveMap) {
        fn.liveMap.inputs.forEach((id, i) => bind(id, i === 2 ? 'array' : 'scalar'))
        walk(fn.body)
        scalar(fn.liveMap.value)
      } else if (!fn.arrayKernel && !bound.has(fn.name)) return false
    }
    return wide && enumerates ? false : { methods, readsSize }
  } catch (error) {
    if (error !== open) throw error
    return false
  }
}
