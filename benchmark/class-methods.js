import { mkdtempSync, rmSync, writeFileSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { pathToFileURL } from 'node:url'
import { compile } from '../dist/index.js'
import { definitions } from '../dist/backend/runtime.js'
import { renderHelper, symbols, units } from '../dist/backend/runtime-linker.js'

const bytes = Buffer.byteLength
const unique = values => [...new Set(values)]
const lifecycle = new Set(['__New', '__Delete'])

// In runtime templates only class members start at exactly four spaces.
// End blocks at the matching indentation, including nested loops and try/finally.
export function classMembers(body) {
  const result = []
  for (const match of body.matchAll(/^    (?:static )?(\w+)(?:\([^()\n]*\))? (=>|\{)/gm)) {
    const start = match.index
    const end = match[2] === '{' ? body.indexOf('\n    }', start) : body.slice(start).search(/\n(?= {0,4}\S|\n)/) + start
    if (end < start) throw Error('Unclosed member ' + match[1])
    result.push([match[1], body.slice(start, end + (match[2] === '{' ? 6 : 0))])
  }
  return result
}

function describe(name, body, callers) {
  const code = body.replace(/"(?:`.|[^"`\n])*"|'(?:`.|[^'`\n])*'|^ *;.*$/gm, '')
  if (/^ts_runtime_\w+\(self\b/i.test(code) && /\b(?:this|super)\b/i.test(code))
    throw Error('Unbound class receiver in ' + name)
  const reads = [], writes = []
  for (const [, field, op] of code.matchAll(/\b(?:this|self)\.(\w+)\s*(\(|:=|[+.*\/-]=|\+\+|--)?/gi)) {
    if (op === '(') continue
    if (op !== ':=') reads.push(field)
    if (op) writes.push(field)
  }
  return { name, bytes: bytes(renderHelper(body)), callers, reads: unique(reads), writes: unique(writes),
    uses: symbols(body).filter(id => !body.toLowerCase().startsWith(id + '(')) }
}

// AHK resolves member names case-insensitively. Unqualified receiver types
// cannot prove dispatch, so separate these candidates from direct calls.
function memberIndex(catalog) {
  const index = new Map()
  function record(key, source) {
    const id = key.toLowerCase()
    if (!index.has(id)) index.set(id, new Set())
    index.get(id).add(source)
  }
  for (const unit of catalog) {
    const bodies = unit.text.startsWith('class ') ? classMembers(unit.text) : [['', unit.text]]
    for (const [name, body] of bodies) {
      const source = name ? unit.symbol + '.' + name : unit.symbol
      const code = body.replace(/"(?:`.|[^"`\n])*"|'(?:`.|[^'`\n])*'|^ *;.*$/gm, '')
      for (const [, key] of code.matchAll(/\.(\w+)\b/g)) record(key, source)
      for (const [, key] of body.matchAll(/\b(?:ObjBindMethod|GetMethod|HasMethod)\([^,\n]+,\s*"(\w+)"/gi)) record(key, source)
      for (const [, key] of code.matchAll(/(?<![.\w])(ts_runtime_\w+)\(/gi)) {
        if (key.toLowerCase() !== unit.symbol) record(key + '.__New', source)
      }
    }
  }
  return index
}

// These are reasons for conservative retention, never roots for the linker.
// New owners must explain their dispatch model before entering the report.
const retention = {
  proxyIntrinsic: 'Proxy operations share the trap lookup and receiver invariant checks',
  recordMap: 'Own/inherited property operations share descriptor storage and AHK Map base calls',
  dataView: 'Construction and bounds checks depend on the live backing buffer',
  sharedBuffer: 'The binary constructor and views share attachment checks',
  byteArray: 'Typed views dispatch through element width, conversion, storage and concrete view factories',
  weakReferences: 'Weak target lifetime is observed through the shared target state',
  javascriptBridge: 'Native handle ownership crosses the JavaScript bridge',
  generator: 'Generator suspension and completion share the continuation state',
  async: 'Promise reactions share settlement and adoption state',
  asyncGenerator: 'Async iterator requests share the pending queue and completion state',
  iterator: 'Iterator methods dispatch on the runtime iterator protocol',
  patternIterator: 'Destructuring advances and closes a shared iterator',
  moduleEvaluation: 'Module evaluation shares readiness and cyclic dependency state',
  moduleNamespace: 'Live export descriptors dispatch through namespace overrides',
  regexp: 'RegExp property operations share lastIndex and descriptor storage',
  atomicWait: 'Waiter callbacks share the timeout and completion state',
}

function coreReason(owner, symbol, name, body) {
  if (lifecycle.has(name)) return 'AHK lifecycle'
  if (name.startsWith('ts_runtime_') || ['Call', 'Construct', 'Invoke'].includes(name)) return 'runtime protocol'
  if (/^    (?:static )?\w+ (?:=>|\{)/.test(body)) return 'property descriptor'
  if (/\b(?:this|super)\.%/.test(body)) return 'computed receiver member'
  if (/\bsuper\./.test(body)) return 'Lexical super requires the declaring class'
  if (symbol.endsWith('iterator')) return 'Runtime iteration and early close use the same cursor'
  if (symbol === 'ts_runtime_directionalmatch') return 'Directional matching shares backtracking and capture state'
  const reason = retention[owner]
  if (!reason) throw Error('Missing dispatch rationale for ' + symbol + '.' + name)
  return reason
}

export function inventory() {
  // Include callers emitted by lowering, which are absent from the template graph.
  const entry = 'test/fixtures/object-methods/main.ts'
  const result = compile({ entry })
  if (!result.ok) throw Error(JSON.stringify(result.diagnostics))
  const program = symbols(result.code.split('\n').filter(line => !line.startsWith('\t') &&
    !/^(?:class )?ts_runtime_\w+.*(?:=>|\{)/.test(line)).join('\n'))
  const catalog = Object.entries(definitions).flatMap(([owner, text]) =>
    units(text).map(unit => ({ owner, ...unit })))
  const index = memberIndex(catalog)
  const classes = []
  for (const unit of catalog) {
    if (!unit.text.startsWith('class ')) continue
    const { symbol, owner } = unit
    const core = classMembers(unit.text).map(([name, body]) => {
      const key = name === '__New' ? symbol + '.__new' : name.toLowerCase()
      const candidates = [...(index.get(key) ?? [])]
      const callers = name === '__New' ? candidates : candidates.filter(id => {
        if (!id.startsWith(symbol + '.')) return false
        const source = classMembers(unit.text).find(([method]) => id === symbol + '.' + method)?.[1]
        return source && new RegExp('\\bthis\\.' + name + '\\b', 'i').test(source)
      })
      return { ...describe(name, body, callers), reason: coreReason(owner, symbol, name, body),
        candidateCallers: candidates.filter(id => !callers.includes(id)) }
    })
    const methods = catalog.filter(item => item.symbol.startsWith(symbol + '_')).map(item =>
      describe(item.text.slice(symbol.length + 1, item.text.indexOf('(')), item.text,
        catalog.filter(other => other.uses.includes(item.symbol)).map(other => other.symbol)
          .concat(program.includes(item.symbol) ? [entry] : [])))
    const total = bytes(renderHelper(unit.text))
    const sum = items => items.reduce((n, item) => n + item.bytes, 0)
    classes.push({ owner, symbol, shellBytes: total - sum(core), initializationBytes: sum(core.filter(m => lifecycle.has(m.name))),
      core, methods, methodBytes: sum(methods) })
  }
  return classes
}

const cases = {
  RegExp: ['new RegExp("a")', 'lastIndex', 'test("a")', 'exec("a")'],
  IntlNumberFormat: ['new Intl.NumberFormat()', 'format', 'format(1)'],
  IntlDateTimeFormat: ['new Intl.DateTimeFormat()', 'format', 'format(0)'],
  IntlCollator: ['new Intl.Collator()', 'compare', 'compare("a","b")'],
  Map: ['new Map<number, number>()', 'size', 'forEach(() => {})'],
  TypedArray: ['new Uint8Array(2)', 'length', 'slice(1)'],
  ArrayBuffer: ['new ArrayBuffer(8)', 'byteLength', 'slice(0)'],
  DataView: ['new DataView(new ArrayBuffer(8))', 'byteLength', 'getUint8(0)'],
  WeakMap: ['new WeakMap<object, number>()', 'get', 'delete({})'],
  Set: ['new Set<number>()', 'size', 'clear()'],
  Date: ['new Date(0)', 'getTime', 'setTime(1)'],
  Function: ['function f() {}', 'length', 'call(null)'],
  Error: ['new Error("e")', 'message', 'toString()'],
}

export function probes() {
  const dir = mkdtempSync(join(tmpdir(), 'method-'))
  const entry = join(dir, 'main.ts')
  const catalog = inventory()
  const methodsById = new Set(catalog.flatMap(item => item.methods.map(m => item.symbol + '_' + m.name.toLowerCase())))
  const rows = []
  try {
    for (const [family, [create, read, call, extra]] of Object.entries(cases)) {
      const prefix = 'const x = ' + create + '; '
      const inputs = { construct: 'export { x }', read: 'x.' + read, call: 'x.' + call,
        reflect: 'Reflect.ownKeys(Object.getPrototypeOf(x))',
        unknown: 'export function get(k: string) { return Reflect.get(x, k) }' }
      if (extra) inputs.exec = 'x.' + extra
      for (const [mode, source] of Object.entries(inputs)) {
        writeFileSync(entry, prefix + source)
        const result = compile({ entry })
        if (!result.ok) throw Error(family + '/' + mode + JSON.stringify(result.diagnostics))
        const methods = [...result.code.matchAll(/^(ts_runtime_\w+)(?=\([^()\n]*\) (?:=>|\{))/gm)]
          .filter(m => methodsById.has(m[1].toLowerCase())).map(m => m[1].slice('ts_runtime_'.length))
        const classes = [...result.code.matchAll(/^class (ts_runtime_\w+)\b/gm)].map(m => m[1].toLowerCase())
        const registrations = [...result.code.matchAll(/^ts_runtime_(?:function(?:Call|Apply|Bind)|createError|errorProperty|errorSet|keyed\w+)\((?=[^()\n]*\) (?:=>|\{))/gmi)]
          .map(m => m[0].slice('ts_runtime_'.length, -1))
        rows.push({ family, mode, bytes: bytes(result.code), methods, classes, registrations })
      }
    }
    return rows
  } finally {
    rmSync(dir, { recursive: true, force: true })
  }
}

if (process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href) {
  console.log(JSON.stringify({ classes: inventory(), probes: probes() }, null, 2))
}
