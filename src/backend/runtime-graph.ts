// A breadth-first traversal also supplies a shortest explanation for each
// retained symbol. Assembly only needs this pass. SCCs are computed by audits.
export interface RuntimeNode {
  symbol: string
  uses: readonly string[]
}

export function reachable(nodes: ReadonlyMap<string, RuntimeNode>, roots: Iterable<string>) {
  const parent = new Map<string, string | null>()
  for (const name of roots) if (nodes.has(name)) parent.set(name, null)
  for (const name of parent.keys()) {
    for (const target of nodes.get(name)!.uses) {
      if (!parent.has(target) && nodes.has(target)) parent.set(target, name)
    }
  }
  return parent
}

export function components(nodes: ReadonlyMap<string, RuntimeNode>) {
  const order = new Map<string, number>(), low = new Map<string, number>()
  const stack: string[] = [], active = new Set<string>()
  const groups: string[][] = []
  const owner = new Map<string, number>()
  function visit(id: string) {
    const position = order.size
    order.set(id, position)
    low.set(id, position)
    stack.push(id)
    active.add(id)
    for (const next of nodes.get(id)!.uses) {
      if (!nodes.has(next)) continue
      if (!order.has(next)) {
        visit(next)
        low.set(id, Math.min(low.get(id)!, low.get(next)!))
      } else if (active.has(next)) low.set(id, Math.min(low.get(id)!, order.get(next)!))
    }
    if (low.get(id) !== position) return
    const members: string[] = []
    let name: string
    do {
      name = stack.pop()!
      active.delete(name)
      owner.set(name, groups.length)
      members.push(name)
    } while (name !== id)
    groups.push(members.sort())
  }
  for (const name of nodes.keys()) if (!order.has(name)) visit(name)
  // Tarjan closes dependency components before their consumers.
  return groups.map((members, index) => {
    const dependencies = new Set<number>()
    for (const name of members) for (const target of nodes.get(name)!.uses) {
      const other = owner.get(target)
      if (other !== undefined && other !== index) dependencies.add(other)
    }
    return { members, dependencies: [...dependencies].sort((a, b) => a - b) }
  })
}
