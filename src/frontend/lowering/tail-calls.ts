import { mapResolvers } from '../../keyed-collections.js'
import { call, name, type Expression, type FunctionDeclaration, type Statement } from '../../ahk.js'

// The worker returns the next argument list only in a true tail position.
// Calling a fresh worker keeps per-call locals, arguments and closures distinct.
export function tailRecursion(fn: FunctionDeclaration, allocate: (hint: string) => string): FunctionDeclaration {
  let recursive = false
  function tail(value: Expression): Expression {
    switch (value.kind) {
      case 'call':
        if (value.callee.kind === 'name' && value.callee.text === 'ts_runtime_dynamicInvoke' &&
            value.args[0]?.kind === 'call' && value.args[1]?.kind === 'call' &&
            value.args[1].callee.kind === 'name' && value.args[1].callee.text === 'ts_runtime_undefined') {
          recursive = true
          return call(name('ts_runtime_tailDynamic'), [name(fn.name), value.callee, ...value.args])
        }
        if (value.callee.kind === 'call' && value.callee.callee.kind === 'name') {
          const resolver = value.callee.callee.text
          if (mapResolvers.some(entry => resolver === 'ts_runtime_' + entry.helper)) return value
          // A tag or a returned callback can resolve to the current function.
          // Evaluate the actual target once and guard on function identity.
          recursive = true
          return call(name('ts_runtime_tailInvoke'), [name(fn.name), value.callee, ...value.args])
        }
        if (value.callee.kind !== 'name' || value.callee.text !== fn.name) return value
        recursive = true
        return call(name('ts_runtime_TailCall'), value.args)
      case 'group': return { ...value, value: tail(value.value) }
      case 'sequence': return { ...value, last: tail(value.last) }
      case 'conditional': return { ...value, yes: tail(value.yes), no: tail(value.no) }
      default: return value
    }
  }
  function rewrite(body: readonly Statement[]): Statement[] {
    return body.map((node): Statement => {
      switch (node.kind) {
        case 'return': return node.value ? { ...node, value: tail(node.value) } : node
        case 'if': return { ...node, then: rewrite(node.then), ...(node.otherwise && { otherwise: rewrite(node.otherwise) }) }
        case 'while':
        case 'once':
        case 'array-loop':
        case 'counted-loop': return { ...node, body: rewrite(node.body) }
        case 'try':
          // A call inside the protected block must still be caught locally.
          return node.catch && !node.finally ? { ...node, catch: { ...node.catch, body: rewrite(node.catch.body) } } : node
        default: return node
      }
    })
  }
  const body = rewrite(fn.body)
  if (!recursive) return fn
  const worker = allocate('tail_step')
  const rest = allocate('tail_args')
  return {
    ...fn, parameters: [], rest, globals: [],
    body: [
      { ...fn, name: worker, body },
      { kind: 'return', value: call(name('ts_runtime_tailLoop'), [name(worker), name(rest)]) },
    ],
  }
}
