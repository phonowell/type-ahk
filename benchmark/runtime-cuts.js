// Diagnostic only. Removing an edge here is a counterfactual, never a linker rule.
import { components } from '../dist/backend/runtime-graph.js'
import { assembly, registry, retentionProjection } from './runtime-graph.js'

function cuts(nodes) {
  return components(nodes).filter(group => group.members.length > 1).map(({ members }) => {
    const local = new Map(members.map(id => [id, nodes.get(id)]))
    const effects = []
    for (const [from, node] of local) {
      for (const to of node.uses) {
        if (!local.has(to) || from === to) continue
        local.set(from, { ...node, uses: node.uses.filter(id => id !== to) })
        const sizes = components(local).map(group => group.members.length).filter(n => n > 1)
        local.set(from, node)
        const remaining = sizes.reduce((sum, n) => sum + n, 0)
        effects.push({ from, to, freed: members.length - remaining, largest: Math.max(0, ...sizes) })
      }
    }
    effects.sort((a, b) => b.freed - a.freed || a.largest - b.largest)
    return { first: members[0], members: members.length, examined: effects.length,
      splits: effects.filter(row => row.largest < members.length) }
  })
}

console.log(JSON.stringify({ projection: cuts(retentionProjection()), assembly: cuts(assembly()), catalog: cuts(registry()),
  protocol: cuts(registry(false, true)) }, null, 2))
