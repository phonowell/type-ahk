import { name, type Expression, type Statement } from '../../ahk.js'

type Region = Extract<Statement, { kind: 'try' }>
type Exit = Extract<Statement, { kind: 'break' | 'continue' | 'return' }>

// AHK forbids jumps out of finally. Only move cleanup into ordinary control
// flow when it can override an earlier completion. Never cross function bodies.
function mapExits(body: readonly Statement[], exit: (node: Exit, depth: number) => Statement[], depth = 0): Statement[] {
  const walk = (items: readonly Statement[]) => mapExits(items, exit, depth)
  return body.flatMap((node): Statement[] => {
    switch (node.kind) {
      case 'return': return exit(node, depth)
      case 'break':
      case 'continue': return (node.depth ?? 1) > depth ? exit(node, depth) : [node]
      case 'while':
      case 'array-loop':
      case 'counted-loop':
      case 'once': return [{ ...node, body: mapExits(node.body, exit, depth + 1) }]
      case 'if': return [{ ...node, then: walk(node.then), ...(node.otherwise && { otherwise: walk(node.otherwise) }) }]
      case 'try': return [{ ...node, body: walk(node.body),
        ...(node.catch && { catch: { ...node.catch, body: walk(node.catch.body) } }),
        ...(node.finally && { finally: walk(node.finally) }) }]
      default: return [node]
    }
  })
}

export function lowerFinally(region: Region, scope: 'global' | 'local', allocate: (hint: string) => string): Statement[] {
  const { finally: cleanup, ...protectedBlock } = region
  if (!cleanup) return [region]
  let overrides = false
  mapExits(cleanup, node => { overrides = true; return [node] })
  if (!overrides) return [region]

  const state = allocate('completion')
  const value = allocate('completion_value')
  const error = allocate('completion_error')
  const number = (value: number): Expression => ({ kind: 'number', value })
  const resume: Statement[] = []
  function save(action: Statement, result?: Expression): Statement[] {
    const id = number(resume.length + 1)
    resume.push({ kind: 'if', test: { kind: 'binary', operator: '==', left: name(state), right: id }, then: [action] })
    const steps: Statement[] = []
    if (result) steps.push({ kind: 'assignment', name: value, value: result })
    steps.push({ kind: 'assignment', name: state, value: id })
    return steps
  }
  const body = mapExits(region.catch ? [protectedBlock] : region.body, (node, depth) => {
    const result = node.kind === 'return' ? node.value : undefined
    return [...save(result ? { ...node, kind: 'return', value: name(value) } :
      node.kind === 'return' ? node : { ...node, depth: (node.depth ?? 1) - depth }, result),
      { kind: 'break', depth: depth + 1 }]
  })
  // An unconditional final jump makes every saved completion unreachable.
  const last = cleanup.at(-1)
  const terminal = last && ['return', 'throw', 'break', 'continue'].includes(last.kind)
  const failed = save({ kind: 'throw', value: name(value) }, name(error))
  return [
    { kind: 'declaration', scope, name: state, value: number(0) },
    { kind: 'declaration', scope, name: value },
    { kind: 'try', body: [{ kind: 'once', body }], catch: { binding: error, body: failed } },
    ...cleanup, ...(terminal ? [] : resume),
  ]
}
