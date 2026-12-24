import type { Expression, FunctionDeclaration } from '../ahk.js'

type Kernel = NonNullable<FunctionDeclaration['arrayKernel']>

// Only literal-seeded reductions over fresh nested calls can discard
// intermediates. Do not cross assignments, shared callbacks or captures.
function arithmetic(e: Expression): boolean {
  if (e.kind === 'group') return arithmetic(e.value)
  return e.kind === 'number' || e.kind === 'name' || (e.kind === 'binary' &&
    ['+', '-', '*'].includes(e.operator) && arithmetic(e.left) && arithmetic(e.right))
}

function eligible({ method, value, inputs }: Kernel) {
  if (method !== 'filter') return arithmetic(value)
  if (value.kind !== 'binary' || !['==', '<', '>', '<=', '>='].includes(value.operator)) return false
  const e = value.left
  return arithmetic(value.right) && (arithmetic(e) || (e.kind === 'call' && e.callee.kind === 'name' &&
    e.callee.text === 'ts_runtime_numberRemainder' && e.args[0]?.kind === 'name' &&
    e.args[0].text === inputs[0] && e.args[1]?.kind === 'number' && e.args[1].value !== 0))
}

// The preceding eligibility proof excludes captures, assignments and
// control flow. A filter retains its input and a map replaces it in place.
function reuseItem(e: Expression, from: string, to: string): Expression {
  const rewrite = (part: Expression) => reuseItem(part, from, to)
  switch (e.kind) {
    case 'name': return e.text === from ? { ...e, text: to } : e
    case 'group': return { ...e, value: rewrite(e.value) }
    case 'binary': return { ...e, left: rewrite(e.left), right: rewrite(e.right) }
    case 'call': return { ...e, args: e.args.map(rewrite) }
    default: return e
  }
}

export function pipeline(receiver: Expression, reduction: Kernel, functions: readonly FunctionDeclaration[]) {
  if (!eligible(reduction)) return
  const stages: { name: string; kernel: Kernel }[] = []
  let source = receiver
  for (let i = functions.length - 2; i >= 0; i--) {
    const fn = functions[i]!, kernel = fn.arrayKernel
    if (!kernel || kernel.method === 'reduce' || !eligible(kernel) || source.kind !== 'call' ||
        source.callee.kind !== 'name' || source.callee.text !== fn.name || source.args.length !== 1) break
    const item = reduction.inputs[1]!
    stages.unshift({ name: fn.name, kernel: { ...kernel, inputs: [item],
      value: reuseItem(kernel.value, kernel.inputs[0]!, item) } })
    source = source.args[0]!
  }
  return stages.length ? { source, stages } : undefined
}
