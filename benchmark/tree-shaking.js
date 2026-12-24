// Run from the repository root after pnpm build, with full git history.
import assert from 'node:assert/strict'
import { execFileSync } from 'node:child_process'
import { mkdirSync, cpSync, mkdtempSync, readdirSync, rmSync, symlinkSync, writeFileSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { dirname, join, relative, resolve } from 'node:path'
import { pathToFileURL } from 'node:url'
import { compile } from '../dist/index.js'
import ts from 'typescript'
import { compileFromFiles } from '../dist/disk-compiler.js'
import { bundleJavaScript } from '../dist/javascript-bundle.js'
import { inventory, classMembers } from './class-methods.js'
import { internalMethods, memberReferences } from '../dist/backend/member-demand.js'
import { definitions } from '../dist/backend/runtime.js'
import { units } from '../dist/backend/runtime-linker.js'
import { outputTrace } from './runtime-graph.js'
import { pnpm } from '../test/package-fixtures.js'

// Compare every emitted class to its template, including members which
// never became standalone symbols and so are invisible to the helper graph.
const classes = new Map(inventory().map(item => [item.symbol, item.core]))
const candidates = new Map(Object.values(definitions).flatMap(units)
  .filter(unit => unit.text.startsWith('class '))
  .map(unit => [unit.symbol, new Set(internalMethods(unit.symbol, unit.text).map(m => m.key))]))
function classTrace(code) {
  const references = new Set()
  memberReferences(code, references)
  const removed = [], conservative = []
  let retained = 0, referenced = 0
  for (const [, symbol, body] of code.matchAll(/^class (ts_runtime_\w+)\b([^]*?^})/gm)) {
    const id = symbol.toLowerCase()
    const members = new Set(classMembers(body.replace(/^\t+/gm, tabs => '    '.repeat(tabs.length))).map(([key]) => key))
    for (const { name, reason } of classes.get(id) ?? []) {
      assert.ok(reason, symbol + '.' + name)
      if (!members.has(name)) {
        removed.push(symbol + '.' + name)
        continue
      }
      retained++
      if (!candidates.get(id)?.has(name.toLowerCase())) continue
      if (references.has(name.toLowerCase())) referenced++
      else conservative.push(symbol + '.' + name)
    }
  }
  return { retained, referenced, removed, conservative }
}

const reference = 'fd363bd014a1377295e9dcc91bc474e5850f7958'
const previous = 'da4e8ea242cd8df2655433b73db5a1088637a5ee'
const receiverBaseline = '3cd9e35e1af2258a6046be7a60e67c98a2fe7f77'
const classBaseline = 'd34f32d769eb56b6f5dc543d6b815820055702f0'
const activationBaseline = '87287279205d7fa0ede621691b0c548e7e7e09d6'
const demandBaseline = '4c01ce21c38b30261a5adc3cdcd67f533bd2c279'
const assemblyBaseline = '9fdc1e6b78d583b23b24e4e47d4173716eaf537f'
const cycleBaseline = '04399e1b69e3d736eafde193297962c4c51d86be'
const baseline = '6a065168412ec34fbc300a2b2a8c505b6bc2a8da'
const root = mkdtempSync(join(tmpdir(), 'link-audit-'))
const probes = {
  map: 'new Map()',
  readOnly: 'const m = new Map<number,number>(); m.get(1)',
  writeOnly: 'const m = new Map<number,number>(); m.set(1,2)',
  fixedMethod: 'function take(a:number[]) { return a["pop"]() } take([1,2])',
  opaqueIndex: 'function read(a:number[], key:number) { return a[key] } read([3],0)',
  pop: 'const a = [1]; a.pop()',
  shift: 'const a = [2,4]; a.shift()',
  reverse: 'const a = [2,4]; a.reverse()',
  choice: 'const a = [3]; const k = Math.random() ? "push" : "pop"; a[k](5)',
  search: 'const a = [2,4]; a.includes(2); a.lastIndexOf(4)',
  join: 'const a = [2,4]; a.join(":")',
  mapChoice: 'const m = new Map<number,number>(); const k = m.size ? "has" : "delete"; m[k](2)',
  lookup: 'const m = new Map<number, string>(); m.set(5,"x"); m.get(5)',
  alias: 'const a = [7,2,4]; const b = a; b.map(x => x * 3)',
  dynamic: 'const a = [1,2]; const k = String(a.length); Reflect.get(a,k); a.map(x => x + 1)',
  external: 'function f(a:number[]) { return a.map(x => x-1) } f([2,4])',
  nested: 'const a = [[1],[2]]; a.map(x => x.length)',
  species: 'const a = [1,2]; Object.defineProperty(a,"constructor",{value:{[Symbol.species]:Array}}); a.map(x => x + 1)',
}

// Check the final text independently of the linker's per-template graph.
function declarations(code) {
  return [...code.toLowerCase().matchAll(/^(?:class )?(ts_runtime_\w+)(?=\([^()\n]*\) (?:=>|\{)| extends | \{)/gm)].map(m => m[1])
}

function inspect(code, original) {
  const names = declarations(code)
  const global = new Set(names)
  const expressions = code.toLowerCase().replace(/"(?:`.|[^"`\n])*"|'(?:`.|[^'`\n])*'|(?:^|\s);[^\n]*/gm, '')
  const body = expressions.replace(/^[ \t]+(?:static )?ts_runtime_\w+\([^()\n]*\) (?=\{|=>)/gm, '')
  const calls = [...body.matchAll(/(?<![.\w])(ts_runtime_\w+)(?=\(|\.bind\(|\.prototype\b)/g)].map(m => m[1])
  // Catch non-call uses, including base classes, callbacks and type tests.
  for (const [, name] of body.matchAll(/(?<![.\w])(ts_runtime_\w+)\b/g)) {
    if (original.has(name)) calls.push(name)
  }
  return { bytes: Buffer.byteLength(code), definitions: names.length,
    duplicate: names.filter((name, i) => names.indexOf(name) !== i),
    unresolved: [...new Set(calls.filter(name => !global.has(name)))].sort() }
}

async function compilerAt(revision) {
  const dir = join(root, revision)
  mkdirSync(dir)
  const archive = join(dir, 'base.tar')
  execFileSync('git', ['archive', '-o', archive, revision])
  execFileSync('tar', ['-xf', archive, '-C', dir])
  symlinkSync(resolve('node_modules'), join(dir, 'node_modules'), 'junction')
  pnpm(dir, ['build'])
  return import(pathToFileURL(join(dir, 'dist/index.js')))
}

try {
  const base = await compilerAt(reference)
  const prior = await compilerAt(previous)
  const s = await compilerAt(baseline)
  const t = await compilerAt(cycleBaseline)
  const u = await compilerAt(assemblyBaseline)
  const y = await compilerAt(activationBaseline)
  const z = await compilerAt(demandBaseline)
  const aa = await compilerAt(classBaseline)
  const ad = await compilerAt(receiverBaseline)
  const rows = []
  const trace = outputTrace()
  function compare(name, entry) {
    const priorReceivers = ad.compile({ entry })
    assert.ok(priorReceivers.ok, name)
    const receiverBytes = Buffer.byteLength(priorReceivers.code)
    const baselineClass = aa.compile({ entry })
    assert.ok(baselineClass.ok, name)
    const classBytes = Buffer.byteLength(baselineClass.code)
    const before = base.compile({ entry })
    const priorResult = prior.compile({ entry })
    assert.ok(priorResult.ok, name)
    const activation = y.compile({ entry })
    assert.ok(activation.ok, name)
    const activationBytes = Buffer.byteLength(activation.code)
    const demand = z.compile({ entry })
    assert.ok(demand.ok, name)
    const demandBytes = Buffer.byteLength(demand.code)
    const previousGraph = trace(demand.code, declarations(demand.code))
    const assembly = u.compile({ entry })
    assert.ok(assembly.ok, name)
    const assemblyBytes = Buffer.byteLength(assembly.code)
    const cycle = t.compile({ entry })
    assert.ok(cycle.ok, name)
    const cycleBytes = Buffer.byteLength(cycle.code)
    const ref = s.compile({ entry })
    assert.ok(ref.ok, name)
    const baselineBytes = Buffer.byteLength(ref.code)
    const after = compile({ entry })
    assert.ok(before.ok && after.ok, JSON.stringify([name, before.diagnostics, after.diagnostics]))
    let boundary
    const mapped = compileFromFiles({ entry, sourceMap: true }, ts.sys, bundleJavaScript, trace => {
      boundary = trace.file ? { ...trace, file: relative(dirname(resolve(entry)), trace.file).replaceAll('\\', '/') } : trace
    })
    assert.ok(boundary, name)
    assert.ok(mapped.ok && mapped.code === after.code, name)
    const original = new Set(declarations(before.code))
    const from = inspect(before.code, original), to = inspect(after.code, original)
    const priorBytes = Buffer.byteLength(priorResult.code)
    rows.push({ name, boundary, members: classTrace(after.code), from, to, receiverBytes, receiverDelta: receiverBytes - to.bytes, activationBytes, activationDelta: activationBytes - to.bytes, previousIntlBytes: previousGraph.intlBytes, previousStartupBytes: previousGraph.startupBytes, classBytes, classDelta: classBytes - to.bytes, demandBytes, demandDelta: demandBytes - to.bytes, assemblyBytes, assemblyDelta: assemblyBytes - to.bytes, cycleBytes, cycleDelta: cycleBytes - to.bytes, baselineBytes, delta: baselineBytes - to.bytes, graph: trace(after.code, declarations(after.code)), saved: from.bytes - to.bytes, priorBytes, incremental: priorBytes - to.bytes })
  }
  for (const [name, source] of Object.entries(probes)) {
    const file = join(root, name + '.ts')
    writeFileSync(file, source)
    compare('probe/' + name, file)
  }
  for (const dir of ['benchmark/fixtures', 'examples', 'test/fixtures']) {
    for (const file of readdirSync(dir, { recursive: true }).sort()) {
      const path = file.replaceAll('\\', '/')
      if (path.includes('node_modules/') || !path.endsWith('.ts') || /\.d\.(ahk\.)?ts$/.test(path)) continue
      if (dir !== 'benchmark/fixtures' && path.includes('/') && !path.endsWith('/main.ts')) continue
      const name = dir + '/' + path
      if (name === 'test/fixtures/registry-javascript/main.ts') {
        const pkg = join(root, 'registry')
        cpSync('test/fixtures/registry-javascript', pkg, { recursive: true })
        writeFileSync(join(pkg, 'package.json'), '{"type":"module","private":true}')
        pnpm(pkg, ['add', '--ignore-scripts', '--save-exact', '@noble/hashes@2.0.1', 'escape-string-regexp@5.0.0'])
        compare(name, join(pkg, 'main.ts'))
      } else compare(name, name)
    }
  }
  console.log(JSON.stringify({ reference, previous, baseline, cycleBaseline, assemblyBaseline, activationBaseline, demandBaseline, classBaseline, receiverBaseline, rows }, null, 2))
  for (const { name, boundary, members, to, graph, saved, incremental, delta, cycleDelta, assemblyDelta, activationDelta, demandDelta, classDelta, receiverDelta } of rows) {
    if (boundary.reason === 'finite') assert.deepEqual(members.conservative, [], name)
    assert.equal(graph.matched + graph.generated.length, to.definitions, name)
    assert.deepEqual(graph.unattributed, [], name)
    assert.deepEqual(graph.linkedCycles, [], name)
    assert.deepEqual(graph.retainedCycles, [], name)
    assert.deepEqual(to.duplicate, [], name)
    assert.deepEqual(to.unresolved, [], name)
    assert.ok(saved >= 0 && incremental >= 0 && delta >= 0 && cycleDelta >= 0 && assemblyDelta >= 0 && activationDelta >= 0 && demandDelta >= 0 && classDelta >= 0 && receiverDelta >= 0, name)
  }
} finally {
  rmSync(root, { recursive: true, force: true })
}
