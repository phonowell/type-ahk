import type { FunctionDeclaration, Statement, RuntimeFunction } from '../ahk.js'
import type { Allocator } from './analysis.js'
import { mapLoop } from './map-loop.js'
import { numericRegion, sequenceRegion, sequenceFallback } from './numeric-region.js'
import { invariantArray } from './array-invariants.js'
import { localMaps } from './local-maps.js'

export function optimize(body: readonly Statement[], bindings: Allocator, runtime: Set<RuntimeFunction>, closed = false): Statement[] {
  const functions = new Map(body.filter((s): s is FunctionDeclaration => s.kind === 'function' &&
    !!(s.liveMap || s.arrayKernel)).map(fn => [fn.name, fn]))
  const scope = (nodes: readonly Statement[]) => localMaps(nodes.map(lower), bindings, runtime)
  const nested = (fn: FunctionDeclaration): FunctionDeclaration => ({ ...fn, body: optimize(fn.body, bindings, runtime, closed) })
  function lower(node: Statement): Statement {
    switch (node.kind) {
      case 'function': return nested(node)
      case 'class': return { ...node, members: node.members.map(m => m.kind === 'method'
        ? { ...m, method: nested(m.method) } : { ...m, ...(m.get && { get: nested(m.get) }), ...(m.set && { set: nested(m.set) }) }) }
      case 'while': {
        const lifted = functions.size && invariantArray(node, functions, bindings, runtime)
        if (lifted) return lifted
        const batch = sequenceRegion(node, bindings)
        const body = node.body.map(lower)
        if (batch) {
          if (runtime.has('arrayWithHoles')) runtime.add('arrayLike')
          return { ...node, body, batch: { ...batch, fallback: sequenceFallback(body[0]!, batch.target) } }
        }
        return { ...node, body }
      }
      case 'once': return { ...node, body: node.body.map(lower) }
      case 'if': return { ...node, then: node.then.map(lower), ...(node.otherwise && { otherwise: node.otherwise.map(lower) }) }
      case 'try': return { ...node, body: node.body.map(lower),
        ...(node.catch && { catch: { ...node.catch, body: node.catch.body.map(lower) } }),
        ...(node.finally && { finally: node.finally.map(lower) }) }
      case 'counted-loop': {
        const region = node.counter && numericRegion(node.count, node.counter, node.body.slice(1), bindings)
        return { ...node, body: node.body.map(lower), ...(region && { region }) }
      }
      case 'array-loop': {
        const fast = node.simpleBinding && node.array && mapLoop(node.body, node.itemName, bindings, closed)
        return { ...node, body: node.body.map(lower), ...(fast && { mapLoop: fast }) }
      }
      default: return node
    }
  }
  return scope(body)
}
