import type { Expression, Statement } from '../ahk.js'
import type { NumericExpression, NumericFunction, NumericStatement } from '../numeric-ir.js'
import type { Allocator } from './analysis.js'

const constant = (value: number): NumericExpression => ({ kind: 'constant', value })
const accumulator = { kind: 'slot', index: 1 } as const
const cursor = { kind: 'slot', index: 5 } as const
const index = { kind: 'slot', index: 2 } as const

// Work on lowered scalar instructions so dynamic coercions and property reads
// cannot accidentally enter a region on the strength of a TS annotation.
export function numericRegion(count: number, counter: string, body: readonly Statement[], bindings: Allocator, item?: string) {
  if (count < (item ? 2 : 256) || count > 2_000_000 || body[0]?.kind !== 'assignment') return
  const target = body[0].name
  const read = (node: Expression): NumericExpression | undefined => {
    switch (node.kind) {
      case 'number': return constant(node.value)
      case 'name': return node.text === target ? accumulator : node.text === counter ? index :
        node.text === item ? { kind: 'double-element', view: 3, index: cursor } : undefined
      case 'group': return read(node.value)
      case 'binary': {
        const operation = node.operator
        if (operation !== '+' && operation !== '-' && operation !== '*') return
        const left = read(node.left), right = read(node.right)
        if (left && right) return { kind: 'arithmetic', operation, left, right }
      }
    }
    return undefined
  }
  const updates: NumericStatement[] = []
  for (const statement of body) {
    if (statement.kind !== 'assignment' || statement.name !== target || !statement.operator) return
    const right = read(statement.value)
    if (!right) return
    updates.push({ kind: 'store', index: accumulator.index,
      value: { kind: 'arithmetic', operation: statement.operator, left: accumulator, right } })
  }
  const inner: NumericStatement[] = item ? [
    { kind: 'store', index: cursor.index, value: constant(0) },
    { kind: 'loop', test: { kind: 'compare', operation: '<', left: cursor, right: { kind: 'slot', index: 4 } },
      body: updates, step: [{ kind: 'store', index: cursor.index,
        value: { kind: 'arithmetic', operation: '+', left: cursor, right: constant(1) } }] },
  ] : updates
  const kernel: NumericFunction = {
    entryBinding: bindings.allocate('region_entry'), frameBinding: bindings.allocate('region_frame'),
    slots: item ? 6 : 3, parameters: [{ kind: 'number', index: accumulator.index },
      ...(item ? [{ kind: 'sequence' as const, index: 3 }] : [])],
    body: [
      { kind: 'store', index: index.index, value: constant(0) },
      { kind: 'loop', test: { kind: 'compare', operation: '<', left: index, right: constant(count) },
        body: inner, step: [{ kind: 'store', index: index.index,
          value: { kind: 'arithmetic', operation: '+', left: index, right: constant(1) } }] },
      { kind: 'return', value: accumulator },
    ],
  }
  return { target, kernel, helper: bindings.allocate('numeric_region'), result: bindings.allocate('region_result') }
}

// Preserve the outer induction variable on successful completion. Sparse,
// accessor-backed and over-budget sequences take the original loop.
export function sequenceRegion(node: Extract<Statement, { kind: 'while' }>, bindings: Allocator) {
  const { test, body } = node
  const [loop, step] = body
  if (body.length !== 2 || test.kind !== 'binary' || test.operator !== '<' || test.left.kind !== 'name' ||
      test.right.kind !== 'number' || !Number.isSafeInteger(test.right.value) ||
      loop?.kind !== 'array-loop' || (!loop.array && loop.itemName !== loop.valueName) || !loop.simpleBinding || loop.items.kind !== 'name' ||
      step?.kind !== 'assignment' || step.name !== test.left.text || step.operator !== '+' ||
      step.value.kind !== 'number' || step.value.value !== 1) return
  const counter = step.name, count = test.right.value, items = loop.items.text
  const region = numericRegion(count, counter, loop.body, bindings, loop.itemName)
  if (!region || new Set([region.target, counter, items, loop.itemName]).size !== 4) return
  return { ...region, items, counter, count }
}

// An array element can be undefined or returned by a user getter despite
// the declared element type. Rebuild coercions at each original operation.
export function genericArithmetic(e: Expression): Expression {
  if (e.kind === 'group') return genericArithmetic(e.value)
  if (e.kind !== 'binary') return e
  const left = genericArithmetic(e.left), right = genericArithmetic(e.right)
  if (!['+', '-', '*'].includes(e.operator)) return { ...e, left, right }
  return { kind: 'call', callee: { kind: 'name', text: 'ts_runtime_arithmetic' },
    args: [{ kind: 'string', value: e.operator }, left, right] }
}

export function sequenceFallback(loop: Statement, target: string): Statement {
  if (loop.kind !== 'array-loop') return loop
  const body = loop.body.map((s): Statement => {
    if (s.kind !== 'assignment' || !s.operator) return s
    const { operator, ...rest } = s
    return { ...rest, value: genericArithmetic({ kind: 'binary', operator,
      left: { kind: 'name', text: target }, right: s.value }) }
  })
  return { ...loop, body: [{ kind: 'if', test: { kind: 'binary', operator: '&&',
    left: { kind: 'binary', operator: 'is', left: { kind: 'name', text: loop.itemName }, right: { kind: 'name', text: 'Float' } },
    right: { kind: 'binary', operator: 'is', left: { kind: 'name', text: target }, right: { kind: 'name', text: 'Float' } } },
    then: loop.body, otherwise: body }] }
}
