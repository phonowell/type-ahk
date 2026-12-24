// Inspect the same declarations and edges used by the AHK linker.
import { functionMetadata } from '../dist/backend/function-source-runtime.js'
import { protocols } from '../dist/backend/intrinsic-protocols.js'
import { definitions } from '../dist/backend/runtime.js'
import { renderHelper, symbols, units, installationRoots, installations, startupPlan } from '../dist/backend/runtime-linker.js'
import { collectionLeaves } from '../dist/backend/collection-leaves.js'
import { components, reachable } from '../dist/backend/runtime-graph.js'
import { pathToFileURL } from 'node:url'

function referencesSelf(body, symbol) {
  return symbols(body.slice(body.toLowerCase().indexOf(symbol) + symbol.length)).includes(symbol)
}

export function registry(closed = false, limited = false) {
  const nodes = new Map()
  function add(owner, text, replace) {
    for (const unit of units(text)) {
      if (!unit.symbol || (!replace && nodes.has(unit.symbol))) throw Error('Invalid runtime declaration in ' + owner)
      const body = renderHelper(unit.text)
      nodes.set(unit.symbol, { symbol: unit.symbol, owner, uses: unit.uses, self: referencesSelf(body, unit.symbol), bytes: Buffer.byteLength(body) })
    }
  }
  // These definitions replace individual operations, never coexist with them.
  const local = new Set(['localRange', 'localSlice', 'localPush', 'localSize', 'localGet'])
  for (const [owner, text] of Object.entries(definitions)) if (text && !local.has(owner)) add(owner, text, false)
  if (limited) for (const [key, text] of Object.entries(protocols)) add('protocol.' + key, text, true)
  if (closed) add('collectionLeaves', collectionLeaves, true)
  return nodes
}

export function graphReport(nodes, roots) {
  const entry = [...roots]
  const { startup } = installationRoots(nodes, entry)
  const parents = reachable(nodes, [...entry, ...startup.map(name => name.toLowerCase())])
  const live = new Map([...parents.keys()].map(id => [id, nodes.get(id)]))
  checkPlan(live, entry, startup)
  const groups = components(live).map(({ members, dependencies }) => ({
    members, dependencies, bytes: members.reduce((sum, id) => sum + live.get(id).bytes, 0),
  }))
  const symbols = [...live.values()].map(({ symbol, owner, bytes, uses }) => ({
    symbol, owner, bytes, parent: parents.get(symbol), uses: uses.filter(id => live.has(id)),
  }))
  return { symbols, groups, startup, selfReferences: [...live.values()].filter(node => node.self).map(node => node.symbol) }
}

// Only entry traversal selects installers. Executing a selected body
// never re-enters demand discovery. Count declaration bytes exactly once.
export function assembly(nodes = registry()) {
  const graph = new Map(nodes)
  for (const [id, node] of nodes) {
    const requested = new Set(installations.filter(([trigger]) => trigger === id).map(([, name]) => name))
    const targets = startupPlan(nodes, requested).map(name => name.toLowerCase())
    const symbol = 'request/' + id
    graph.set(symbol, { symbol, owner: 'demand', bytes: 0,
      uses: [id, ...node.uses.map(name => 'request/' + name), ...targets] })
  }
  return graph
}

function checkPlan(nodes, roots, startup) {
  const graph = assembly(nodes)
  const visited = reachable(graph, roots.map(name => 'request/' + name))
  for (const id of nodes.keys()) if (!visited.has(id)) throw Error('Unplanned runtime declaration ' + id)
  for (const [trigger, name] of installations) {
    if (nodes.has(trigger) && !startup.includes(name)) throw Error('Missing installation for ' + trigger)
  }
  return graph
}

// Keep the old recursive selection model visible for size diagnostics.
export function retentionProjection(nodes = registry()) {
  const linked = new Map(nodes)
  for (const [trigger, installer] of installations) {
    const node = linked.get(trigger)
    const target = installer.toLowerCase()
    if (node && linked.has(target)) linked.set(trigger, { ...node, uses: [...node.uses, target] })
  }
  return linked
}

// Keep adjacency, including edges within an existing SCC. Module names alone
// cannot detect new back edges between functions owned by the same module.
export function cycles(nodes) {
  return components(nodes).filter(group => group.members.length > 1).map(({ members }) => {
    const inside = new Set(members)
    const edges = members.map(id => {
      const node = nodes.get(id)
      return [id, node.owner, ...node.uses.filter(name => inside.has(name)).sort()]
    })
    return { edges, bytes: members.reduce((sum, id) => sum + nodes.get(id).bytes, 0) }
  })
}

export function cycleInventory() {
  const result = {}
  for (const [label, nodes] of Object.entries({
    catalog: registry(), protocol: registry(false, true),
    privateStorage: registry(true), combined: registry(true, true),
  })) {
    result[label] = cycles(nodes)
    result[label + 'Assembly'] = cycles(assembly(nodes))
  }
  return result
}

if (process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href) {
  const all = registry(), closed = registry(true)
  const roots = ['ts_runtime_arraypop', 'ts_runtime_arrayshift', 'ts_runtime_arrayreverse']
  console.log(JSON.stringify({
    installations, projectedCycles: cycles(retentionProjection()), assemblyCycles: cycles(assembly()),
    catalog: graphReport(all, all.keys()),
    generic: graphReport(all, roots),
    protocol: graphReport(registry(false, true), roots),
    privateStorage: graphReport(closed, roots),
  }))
}

// Match the exact emitted templates. Any generated wrapper, native body,
// host additions or application code left over supplies conservative roots.
export function outputTrace() {
  const variants = new Map()
  const variantsOfProtocols = Object.entries(protocols).map(([key, value]) => ['protocol.' + key, value])
  for (const [owner, text] of [...Object.entries(definitions), ...variantsOfProtocols, ['functionMetadata', functionMetadata], ['collectionLeaves', collectionLeaves]]) {
    if (!text) continue
    for (const unit of units(text)) {
      if (!unit.symbol) continue
      const body = renderHelper(unit.text)
      const list = variants.get(unit.symbol) ?? []
      list.push({ owner, body, symbol: unit.symbol, uses: unit.uses, bytes: Buffer.byteLength(body) })
      variants.set(unit.symbol, list)
    }
  }
  return function trace(code, names) {
    const live = new Map()
    let cursor = 0, program = ''
    for (const match of code.matchAll(/^(?:class )?(ts_runtime_\w+)(?=\(| extends | \{)/gm)) {
      const name = match[1].toLowerCase()
      let node = variants.get(name)?.find(x => code.startsWith(x.body + '\n', match.index))
      // Demand-specific tables are real declarations too. Reparse the
      // emitted body so an installer cannot justify its own reachability.
      if (!node && variants.has(name) && /^ts_runtime_\w+\([^()\n]*\) \{/.test(code.slice(match.index, match.index + 256))) {
        const end = code.indexOf('\n}', match.index)
        if (end < 0) throw Error('Unterminated specialized declaration ' + name)
        const body = code.slice(match.index, end + 2)
        node = { symbol: name, owner: 'demand.' + variants.get(name)[0].owner, body,
          uses: symbols(body).filter(ref => ref !== name), bytes: Buffer.byteLength(body) }
      }
      if (!node) continue
      program += code.slice(cursor, match.index) + '\n'
      cursor = match.index + node.body.length
      live.set(name, node)
    }
    program += code.slice(cursor)
    const roots = symbols(program).filter(name => live.has(name))
    const parents = reachable(live, roots)
    const unattributed = [...live.keys()].filter(name => !parents.has(name))
    const bytes = [...live.values()].reduce((sum, value) => sum + value.bytes, 0)
    const replacements = [...live.values()].filter(x => x.owner === 'collectionLeaves' || x.owner.startsWith('local') || x.owner.startsWith('protocol.') || x.owner.startsWith('demand.'))
      .map(x => [x.symbol, x.owner])
    const generated = names.filter(name => !live.has(name))
    // Include specialized dispatch tables and generated wrappers in the SCC
    // scan. They remain conservative roots for the independent reachability audit.
    const linked = new Map(live)
    const headers = [...code.matchAll(/^(?:class )?(ts_runtime_\w+)(?=\([^()\n]*\) (?:=>|\{)| extends | \{)/gm)]
    for (const header of headers) {
      const symbol = header[1].toLowerCase()
      if (linked.has(symbol)) continue
      const start = header.index
      const end = code.indexOf('\n', start)
      const block = code.slice(start, end).endsWith('{')
      const last = block ? code.indexOf('\n}', end) : end
      if (last < 0) throw Error('Unterminated runtime declaration ' + symbol)
      const body = code.slice(start, block ? last + 2 : last)
      linked.set(symbol, { symbol, owner: 'generated', uses: symbols(body).filter(ref => ref !== symbol), bytes: Buffer.byteLength(body) })
    }
    const linkedCycles = cycles(linked).map(({ edges, bytes }) => ({
      first: edges[0][0], members: edges.length, bytes,
      internalEdges: edges.reduce((sum, row) => sum + row.length - 2, 0),
      unexpected: edges.flatMap(([id, , ...targets]) =>
        targets.map(target => [id, target])),
      generated: edges.filter(row => row[1] === 'generated').map(row => row[0]),
    }))
    const startup = [...code.matchAll(/^(ts_runtime_install\w+)\(\)$/gm)].map(match => match[1])
    // Rebuild demand without letting a redundant startup call justify itself.
    // Generated declarations stay conservative roots even if also parsed above.
    const direct = symbols(program.replace(/^ts_runtime_install\w+\(\)$/gm, ''))
    const expected = installationRoots(linked, direct).startup
    if (startup.join() !== expected.join()) throw Error('Incorrect runtime startup ' + startup + ' expected ' + expected)
    const reach = reachable(linked, direct)
    const installed = [...live.values()].filter(node => !reach.has(node.symbol))
    const startupBytes = installed.reduce((n, node) => n + node.bytes, 0)
    const exclusive = {}
    for (const omit of startup) {
      const others = startup.filter(name => name !== omit).map(name => name.toLowerCase())
      const remaining = reachable(linked, [...direct, ...others])
      exclusive[omit] = installed.reduce((n, node) => n + (remaining.has(node.symbol) ? 0 : node.bytes), 0)
    }
    const projectedCycles = cycles(retentionProjection(linked)).map(({ edges }) => edges.length)
    const retainedCycles = cycles(checkPlan(linked, direct, startup)).map(({ edges }) => edges.length)
    const intl = [...linked.values()].filter(node => node.symbol.startsWith('ts_runtime_intl'))
    const intlBytes = intl.reduce((sum, node) => sum + node.bytes, 0)
    return { roots, startup, startupBytes, intlBytes, intlDeclarations: intl.length, exclusive, replacements, generated, unattributed, matched: live.size, bytes, linkedCycles, retainedCycles, projectedCycles }
  }
}
