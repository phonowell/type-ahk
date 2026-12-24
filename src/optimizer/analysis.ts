import type { Expression, Statement } from '../ahk.js'

export interface Allocator { allocate(hint: string): string }

export function isCall(e: Expression | undefined, target: string): e is Extract<Expression, {kind: 'call'}> {
  return e?.kind === 'call' && e.callee.kind === 'name' && e.callee.text === target
}

// Binding names are unique across lowered scopes. Index nested references at
// the enclosing statement so unknown calls, captures and joins are barriers.
export function references(body: readonly Statement[]) {
  const uses = new Map<string, Set<number>>()
  function visit(value: unknown, index: number) {
    if (!value || typeof value !== 'object') return
    for (const [field, child] of Object.entries(value)) {
      if (field === 'source') continue
      if (typeof child === 'string') {
        if (field === 'value' || field === 'kind') continue
        let indices = uses.get(child)
        if (!indices) uses.set(child, indices = new Set())
        indices.add(index)
      } else visit(child, index)
    }
  }
  body.forEach(visit)
  return uses
}

export function localAliases(body: readonly Statement[], start: number, root: string,
  uses: ReturnType<typeof references>) {
  const names = new Set([root])
  const sites = new Set<number>()
  for (const id of names) {
    for (const index of uses.get(id) ?? []) {
      const s = body[index]!
      if (index === start || (s.kind === 'declaration' && s.name === id)) continue
      if (index < start) return
      if (s.kind === 'declaration' && s.value?.kind === 'name' && s.value.text === id &&
          s.scope !== 'static') names.add(s.name)
      else sites.add(index)
    }
  }
  return { names, sites: [...sites].sort((a, b) => a - b) }
}
