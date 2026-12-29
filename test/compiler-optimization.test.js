import assert from 'node:assert/strict'
import { readFileSync, writeFileSync } from 'node:fs'
import { join } from 'node:path'
import { test } from 'node:test'
import { compile } from '../dist/index.js'
import { workspace } from './workspace-fixture.js'
import { assertCode, fixtures } from './compiler-fixture.js'

test('PF1 and PF2 put the step at the end of a loop without continue', (t) => {
  const entry = join(workspace(t), 'numeric-loop.ts')
  writeFileSync(entry, 'let total = 0\nconst limit = 10\nfor (let index = 0; index < limit; index++) total += index\n')
  const code = assertCode(entry)
  assert.doesNotMatch(code, /first_iteration/)
  assert.match(code, /while \(ts_index < ts_limit\)/)
  assert.match(code, /ts_total \+= ts_index/)
  assert.match(code, /ts_index \+= 1\.0/)
  assert.doesNotMatch(code, /ts_runtime_stepNumeric/)
  assert.doesNotMatch(code, /ts_total := \(ts_total \+ 45\.0\)/)
  writeFileSync(entry, 'let total = 0\nfor (const value of [2, 3]) total += value * (total + 3)\n')
  const traversal = assertCode(entry)
  assert.match(traversal, /ts_total \+= \(ts_value \* \(ts_total \+ 3\.0\)\)/)
  assert.doesNotMatch(traversal, /ts_runtime_arithmetic|ts_left_operand/)
  writeFileSync(entry, 'let total = 2\nconst result = total * ((total = 4) + 3)\n')
  assert.match(assertCode(entry), /ts_left_operand := ts_total/)
})

test('PF24 proves native numeric updates in try blocks and retains checks across exceptional entry', (t) => {
  const entry = join(workspace(t), 'native-float.ts')
  writeFileSync(entry, `import { Buffer, NumGet } from 'type-ahk/ahk'
const bytes = new Buffer(4)
let total = 0
try {
  for (let index = 0; index < bytes.Size; index++) total += NumGet(bytes, index, 'UChar')
} finally {
  total += 1
}
`)
  const code = assertCode(entry)
  assert.match(code, /ts_total \+= Float\(NumGet\(ts_bytes, Integer\(ts_index\), "UChar"\)\)/)
  assert.match(code, /ts_index \+= 1\.0/)
  assert.match(code, /finally \{\s+ts_total := \(\(ts_total is Float\)/)
})

test('PF27 keeps the early read for captured bindings and writes inside native operands', (t) => {
  const entry = join(workspace(t), 'native-operands.ts')
  writeFileSync(entry, `import { Buffer, NumGet } from 'type-ahk/ahk'
const bytes = new Buffer(8)
for (let index = 0; index < bytes.Size; index++) {
  const beforeWrite = index + NumGet(bytes, (index = 0), 'UChar')
}
function captured() {
  let counter = 2
  const change = () => { counter = 0; return 0 }
  return counter + NumGet(bytes, change(), 'UChar')
}
`)
  const code = assertCode(entry)
  assert.match(code, /while \(ts_index < Float\(ts_bytes.Size\)\)/)
  assert.match(code, /ts_left_operand\w* := ts_index/)
  assert.match(code, /ts_left_operand\w* := ts_counter/)
})

test('PF28 counts only fixed loops whose bodies leave the lexical counter alone', (t) => {
  const entry = join(workspace(t), 'counted.ts')
  writeFileSync(entry, `let total = 0
for (let i = 0; i < 32; ++i) total += i
for (let j = 0; j < 16; j++) {
  total += j
  j++
}
const captured: (() => number)[] = []
for (let k = 0; k < 8; k++) captured.push(() => k)
`)
  const code = assertCode(entry)
  assert.match(code, /Loop 32 \{\s+(?:local|global) ts_i := \(A_Index - 1\.0\)/)
  assert.doesNotMatch(code, /Loop (?:16|8) \{/)

  writeFileSync(entry, `import { A_TickCount } from 'type-ahk/ahk'
for (let i = 0; A_TickCount < 100; i++) {
  const untouched = i
}
`)
  assert.match(assertCode(entry), /while \(Float\(A_TickCount\) < 100\.0\)/)
})

test('PF31 emits native division only for a known nonzero divisor', (t) => {
  const entry = join(workspace(t), 'division.ts')
  writeFileSync(entry, 'function quotient(value: number) { return value / 2 }\n')
  const direct = assertCode(entry)
  assert.match(direct, /return \(ts_value \/ 2\.0\)/)
  assert.doesNotMatch(direct, /ts_runtime_numberDivide/)
  writeFileSync(entry, 'function quotient(value: number) { return value / -0 }\n')
  assert.match(assertCode(entry), /ts_runtime_numberDivide\(ts_(?:value|left_operand)(?:_\d+)?,/)
})

test('NN2 emits native code only for closed numeric functions with loops', (t) => {
  const entry = join(workspace(t), 'native-numbers.ts')
  writeFileSync(entry, 'let offset = 1\nfunction sum(n: number): number {\n' +
    'let x = 0\nfor (let i = 0; i < n; i++) x += i\nreturn x\n}\n' +
    'function capture(n: number): number {\nfor (let i = 0; i < n; i++) offset++\nreturn offset\n}\n')
  const result = compile({ entry })
  assert.equal(result.ok, true, JSON.stringify(result))
  const code = result.code
  assert.equal((code.match(/:= ts_runtime_nativeNumberEntry\("/g) ?? []).length, 1)
  assert.match(code, /if \(ts_native_entry && IsSet\(ts_n\) && ts_n is Float\)/)
  assert.match(code, /while \(ts_i < ts_n\)/)
})

test('PF40 emits discarded method calls in order without storing the result', (t) => {
  const entry = join(workspace(t), 'entry.ts')
  writeFileSync(entry, 'const m = new Map<number, number>()\nm.set(1, 2)\nconst result = m.get(1)\n')
  const code = assertCode(entry)
  assert.match(code, /^\treturn /m)
  assert.match(code, /^ts_member_receiver := ts_m\nts_runtime_mapSet\(ts_member_receiver\)\(ts_member_receiver, 1\.0, 2\.0\)/m)
  assert.match(code, /ts_result := \(\(ts_member_receiver_2 := ts_m\), ts_runtime_mapGet\(ts_member_receiver_2\)\(ts_member_receiver_2, 1\.0\)/)
  assert.doesNotMatch(code, /ts_discard/)
})

test('NN4 isolates ordered scalar updates and retains the counted fallback', t => {
  const entry = join(workspace(t), 'region.ts')
  writeFileSync(entry, `let total = 1, other = 2
for (let i = 0; i < 4096; i++) { total += i * 0.5; total -= 0.25 }
for (let i = 0; i < 4096; i++) { total += i; other += i }
for (let i = 0; i < 4096; i++) { if (i === 2) break; total += i }
for (let i = 0; i < 4096; i++) total += Math.sin(i)
for (let i = 0; i < 2000001; i++) total += i`)
  const result = compile({ entry })
  assert.equal(result.ok, true)
  assert.equal(result.code.match(/:= ts_numeric_region/g)?.length, 1)
  assert.match(result.code, /ts_numeric_region\(ts_total\).*is Float\)\n    ts_total := ts_region_result\nelse\nLoop 4096/)
})

test('PF42 and PF44 inline closed arithmetic arrows while retaining captures and effects', t => {
  const entry = join(workspace(t), 'arrays.ts')
  writeFileSync(entry, `const xs = [1, 2, 3]
let offset = 1
const sum = xs.map(x => x * 3).filter(x => x > 4).reduce((a, b) => a + b, 2)
xs.map(x => x + offset)
xs.map(x => { offset++; return x + 1 })
xs.reduce((a, b) => a + b)
xs.filter((x, i) => x > i)`)
  const code = assertCode(entry)
  assert.equal(code.match(/offset := slot - 1/g)?.length, 3)
  assert.equal(code.match(/^ts_callback\w*\(items,/gm)?.length, 3)
  assert.match(code, /ts_runtime_arrayMap\(ts_array_receiver, ts_runtime_functionSource/)
  assert.match(code, /ts_runtime_arrayReduce\(ts_array_receiver_\d+, ts_runtime_functionSource/)
  assert.match(code, /ts_runtime_arrayFilter\(ts_array_receiver_\d+, ts_runtime_functionSource/)
})

test('PF45 prunes unused Map resolvers and avoids a tail trampoline for returned lookups', t => {
  const entry = join(workspace(t), 'lookup.ts')
  writeFileSync(entry, 'function read(m: Map<number, number>, key: number) { return m.get(key) }\n')
  const code = assertCode(entry)
  assert.match(code, /ts_runtime_mapGet\(receiver, probe := false\) \{/)
  assert.doesNotMatch(code, /ts_runtime_map(?:Set|Delete)\(receiver,|ts_runtime_tailLoop\(/)
})

test('PF46 probes stable Map operations only in closed array loops', t => {
  const entry = join(workspace(t), 'map-loop.ts')
  writeFileSync(entry, `let m = new Map<number, number>()
const values = [1, 2, 3]
let sum = 0
for (const k of values) m.set(k, k * 3)
for (const k of values) sum += m.get(k)!
for (const k of values) m.delete(k)
for (const k of values) { m = new Map(); m.set(k, k) }
for (const k of values) m.set(k, Math.sin(k))
for (const k of values) { m.get(k); values.push(k) }`)
  const code = assertCode(entry)
  assert.equal(code.match(/ts_runtime_map\w+\(ts_m, true\)/g)?.length, 3)
  assert.match(code, /ts_map_slot := ts_m\.Lookup\.Get\(ts_map_index, false\)/)
  assert.match(code, /ts_map_linear_2 := false.*ts_runtime_arithmetic/)
})

test('AO01–04 specialize private aliases and reject escape, missing coverage and effects', t => {
  const entry = join(workspace(t), 'local.ts')
  const prefix = `const xs = [2, 5, 2], ys = [3]
const m = new Map<number, number>()
const alias = m
let sum = 0
`
  const fill = 'for (const k of xs) alias.set(k, k * 3)\n'
  const read = 'for (const k of xs) sum += m.get(k)!\n'
  function build(source) {
    writeFileSync(entry, prefix + source)
    return assertCode(entry)
  }
  const code = build(fill + read)
  assert.match(code, /ts_private_map\w* := Map\(\)/)
  const mapped = compile({ entry, sourceMap: true })
  assert.equal(mapped.code, code)
  assert.ok(mapped.sourceMap.some(s => s.line === 6 && code.split('\n')[s.generatedLine - 1].includes('ts_private_map')))
  for (const other of [
    fill + read + 'const copy = [alias]',
    fill + read + 'function expose() { return m }',
    fill + read + 'alias.entries()',
    fill + read.replace('of xs', 'of ys'),
    fill.replace('k * 3', 'Math.sin(k)') + read,
    fill + 'if (sum) m.clear()\n' + read,
  ]) assert.doesNotMatch(build(other), /:= Map\(\)\n\s*for ts_loop_value in ts_xs|ts_private_map\w* :=/)
})

test('AO05–07 fuse closed array chains with guarded species and preserve fallback', t => {
  const entry = join(workspace(t), 'pipeline.ts')
  const code = chain => {
    writeFileSync(entry, 'const xs = [1, 2, 3]; let visits = 0; const result = xs.' + chain)
    return assertCode(entry)
  }
  const fused = code('map(x => x * 3).filter(x => x % 2 === 0).reduce((s,x) => s - x, 7)')
  assert.doesNotMatch(fused, /ts_runtime_builtInPrototype/)
  writeFileSync(entry, 'function run(xs: number[]) { return xs.map(x => x * 3).reduce((s,x) => s - x, 7) }')
  assert.match(assertCode(entry), /descriptor.Get == ctor.ts_runtime_originalSpecies/)
  assert.match(fused, /items := ts_callback_2\(ts_callback\(items\)\)/)
  for (const other of ['map(x => ++visits).reduce((s,x) => s+x, 0)',
    'map(x => x*2).reduce((s,x) => s+x)', 'filter(x => x % 0 === 0).reduce((s,x) => s+x, 1)'])
    assert.doesNotMatch(code(other), /descriptor.Get == ctor.ts_runtime_originalSpecies/)
})

test('AO06 batches ordered dense reductions and excludes mutation and cross-target updates', t => {
  const entry = join(workspace(t), 'batch.ts')
  const code = body => {
    writeFileSync(entry, `let total = 0, other = 0
const xs = [1,2,3]
for (let i = 0; i < 400; i++) {
  for (const x of xs) { ${body} }
}`)
    return assertCode(entry)
  }
  const fast = code('total += x * (i + 1)')
  assert.match(fast, /storage := Buffer\(items.Length \* 8\)/)
  assert.match(fast, /f2410f10[0-9a-f]{2}c0/)
  assert.match(fast, /ts_i := 400.0/)
  writeFileSync(entry, `const xs = new Array<number>(4)
let sum = 0
for (let i = 0; i < 300; i++) for (const x of xs) sum += x * i`)
  assert.match(assertCode(entry), /ts_runtime_arithmetic\("\+", ts_sum, ts_runtime_arithmetic\("\*", ts_x, ts_i\)\)/)
  for (const body of ['total += x; xs.push(x)', 'total += x; other += i', 'total += other * x'])
    assert.doesNotMatch(code(body), /storage := Buffer\(items.Length/)
})

test('AO08 round trips all packed Unicode case mappings and CLDR language groups', async () => {
  const { unicodeCaseRuntime } = await import('../dist/backend/unicode-case-runtime.js')
  const { uppercaseData, lowercaseData } = await import('../dist/backend/unicode-case-data.js')
  const { intlLocaleRuntime } = await import('../dist/backend/intl-runtime.js')
  const { languageGroups } = await import('../dist/backend/locale-data.js')
  const payload = (runtime, name) => [...runtime.split('ts_runtime_' + name + '() {').at(-1)
    .split('\n}')[0].matchAll(/data [.:]= "([^"]+)"/g)].map(m => m[1]).join('')
  const hex = n => n.toString(16).toUpperCase().padStart(4, '0')
  for (const [name, original] of [['uppercaseData', uppercaseData], ['lowercaseData', lowercaseData]]) {
    const packed = payload(unicodeCaseRuntime, name)
    assert.ok(packed.length < original.length / 2)
    const rows = packed.split(';').flatMap(row => {
      const fields = row.split(':')
      if (fields.length === 2) return [row]
      const [point, stride, count, delta] = fields.map(Number)
      return Array.from({ length: count }, (_, i) => hex(point + i * stride) + ':' + hex(point + i * stride + delta))
    })
    assert.deepEqual(rows, original.split(';').filter(Boolean))
  }
  const data = payload(intlLocaleRuntime.replace('Default(language) {', 'Default() {'), 'intlLanguageDefault')
  const decoded = {}, slots = new Set()
  for (const row of data.split(';')) {
    const [label, codes] = row.split(':')
    const group = []
    let slot = -1, scale = 1
    for (const char of codes) {
      const point = char.charCodeAt(0)
      slot += (point - (point >= 97 ? 97 : 65)) * scale
      if (point >= 97) { scale *= 30; continue }
      assert.ok(slot >= 0 && slot < 26 ** 3 && !slots.has(slot))
      slots.add(slot)
      group.push(String.fromCharCode(97 + Math.floor(slot / 676), 97 + Math.floor(slot / 26) % 26, 97 + slot % 26))
      scale = 1
    }
    assert.equal(scale, 1)
    decoded[label.toLowerCase()] = group.join(' ')
  }
  assert.deepEqual(decoded, languageGroups)
  const { extensionAliases, likelySubtags, variantAliases, numberingDigits } = await import('../dist/backend/locale-data.js')
  for (const [name, table] of [['intlExtensionAlias', extensionAliases], ['intlLikelyTag', likelySubtags], ['intlVariantAlias', variantAliases]]) {
    const rows = payload(intlLocaleRuntime.replace(name + '(key) {', name + '() {'), name)
    assert.deepEqual(Object.fromEntries(rows.split(';').map(row => row.split(':'))), table)
  }
  const { intlLocalesRuntime } = await import('../dist/backend/intl-runtime.js')
  const digits = JSON.parse('[' + intlLocalesRuntime.match(/sets := Map\(([^)]+)\)/)[1] + ']')
  const sets = {}
  for (let i = 0; i < digits.length; i += 2) {
    const first = digits[i + 1]
    sets[digits[i]] = typeof first === 'number' ? Array.from({ length: 10 }, (_, n) => String.fromCodePoint(first + n)).join('') : first
  }
  assert.deepEqual(sets, numberingDigits)
})

test('AO04 indexed private maps require proven key coverage independent of length and key identity', t => {
  const entry = join(workspace(t), 'indexed.ts')
  const source = `const xs = [1, 2, 2, 3]
const table = new Map<number, number>()
let sum = 1
for (let j = 0; j < 5; j++) {
  for (let i = 0; i < 4; i++) table.set(xs[i]!, 7)
  for (let k = 0; k < 3; k++) sum += table.get(xs[k]!)!
  sum += table.size
}`
  function build(input) {
    writeFileSync(entry, input)
    return assertCode(entry)
  }
  const fast = build(source)
  assert.match(fast, /ts_indexed_map := Map\(\)/)
  assert.match(fast, /Loop 4 \{[\s\S]*ts_normalized_keys\)\[A_Index\][\s\S]*ts_i := 4\.0/)
  assert.doesNotMatch(fast, /ts_map_operand/)
  const reset = source.replace('for (let i', 'table.clear(); for (let i')
  assert.match(build(reset), /ts_map_operand.Push[\s\S]*ts_map_operand\)\[A_Index\]/)
  assert.doesNotMatch(build(reset.replace('k++', 'k += 2')), /ts_map_operand/)
  assert.doesNotMatch(build(reset.replaceAll('< 4', '< 70000').replace('k < 3', 'k < 70000')), /ts_map_operand/)
  for (const input of [source.replace('i++', 'i += 2'), source.replace('k < 3', 'k < 5'),
    source.replace('for (let k', 'table.clear(); for (let k'), source.replace('xs[k]', 'xs[k + 1]'),
    source + '\nconst expose = () => table', source.replace('7)', 'Math.random())')])
    assert.doesNotMatch(build(input), /ts_indexed_map := Map\(\)/)
})

test('AO03 snapshots bare arguments and array elements before later calls can mutate them', t => {
  const entry = join(workspace(t), 'order.ts')
  writeFileSync(entry, `let reads = 0
function step() { return ++reads }
const xs = [reads, step(), reads]
xs.push(step(), reads, step(), reads)`)
  const code = assertCode(entry)
  assert.equal(code.match(/ts_runtime_snapshot\(ts_reads\)/g)?.length, 2)
})

test('AO08 private key normalization resolves its own runtime dependencies', async () => {
  const { linkProgram } = await import('../dist/backend/runtime-linker.js')
  const link = name => linkProgram({ runtime: new Set([name]), statements: [] }, '', 'ts_runtime_' + name + '()').join('\n')
  const helpers = link('privateKeys')
  assert.match(helpers, /^ts_runtime_collectionKey\(value\) \{/m)
  assert.doesNotMatch(helpers, /ts_runtime_keyedIntrinsic/)
  assert.match(link('privateSize'), /^ts_runtime_keyedIntrinsic\(label\) =>/m)
  assert.doesNotMatch(helpers, /^ts_runtime_map(?:Clear|Set|Get|Delete)\(/m)
  assert.doesNotMatch(link('integerKeys'), /ts_runtime_keyedIntrinsic/)
  assert.equal(link('snapshot').trim(), 'ts_runtime_snapshot(value) => value')
})

test('AO03 native conversions need a snapshot only when evaluating the operand can write', t => {
  const entry = join(workspace(t), 'conversion.ts')
  writeFileSync(entry, `import { Buffer, NumGet } from 'type-ahk/ahk'
let block = new Buffer(4)
let i = 1
function replace() { block = new Buffer(8); return 1 }
const first = NumGet(block, i + 1, 'UChar')
const second = NumGet(block, replace(), 'UChar')`)
  const code = assertCode(entry)
  assert.match(code, /NumGet\(ts_block, Integer\(\(ts_i \+ 1.0\)\)/)
  assert.match(code, /NumGet\(ts_runtime_snapshot\(ts_block\), Integer\(ts_replace\(\)\)/)
})

test('AO08 closed arrays keep alias identity and do not import dynamic dispatch', t => {
  const code = assertCode(join(fixtures, 'closed-arrays.ts'))
  assert.ok(Buffer.byteLength(code) < 2000)
  assert.match(code, /items\.Clone\(\)/)
  assert.doesNotMatch(code, /ts_runtime_dynamicRead/)
  const entry = join(workspace(t), 'open.ts')
  function build(source) {
    writeFileSync(entry, source)
    return assertCode(entry)
  }
  assert.match(build('const a = [1,,3]; const n = a[1]'), /ts_runtime_undefined\(\)/)
  for (const source of [
    'const a = [1]; const offset = 0; const copy = a.slice(offset)',
    'const a = [1]; const copy = a.slice(0.25)',
    'const a = [1]; const alias = a; Object.freeze(alias); a.push(2)',
    'function append(a: number[]) { return a.push(2) }',
    'let a = [1]; a = [2]; a.push(3)',
    'const a = [1]; const index = 0; const n = a[index]',
    'const a = [1]; const x = [a]; a.push(3)',
  ]) assert.match(build(source), /ts_runtime_dynamicRead/)
})

test('AO05 map blocks with live writes keep length and read each position again', t => {
  const entry = join(workspace(t), 'visit.ts')
  const build = body => {
    writeFileSync(entry, `const xs = [1, 2]; const ys = xs.map((v, i, a) => { ${body} })`)
    return assertCode(entry)
  }
  const indexed = build('if (i === 0) a.push(4); return v + i')
  assert.match(indexed, /slot := A_Index[\s\S]*ts_a := items[\s\S]*mapped := ts_runtime_arithmetic/)
  assert.doesNotMatch(indexed, /Loop Min\(length, [0-9]+\) \{\s+slot := A_Index/)
  const bounded = build('if (i === 0) a.push(4); if (3 === i) a.length = 1; return v + 2')
  assert.match(bounded, /Loop Min\(length, 4\)[\s\S]*offset := 4[\s\S]*if slot > length/)
  for (const body of ['if (i === v) a.push(4); return v + 2', 'if (i === 1) a.push(4); else a.push(5); return v + 2'])
    assert.doesNotMatch(build(body), /Loop Min\(length, [0-9]+\) \{\s+slot := A_Index/)
  for (const body of [
    'if (v) return i; return v + i',
    'const next = () => v + i; return next()',
    'let n = v; n++; return n + i',
    'if (i) throw new Error(); return v * 2',
  ]) assert.match(build(body), /ts_runtime_arrayMap\(ts_array_receiver/)
})

test('AO04/06/07 forward only complete stores by key, with sign and method guards', t => {
  const entry = join(workspace(t), 'fold.ts')
  const example = `const values = [0, 2, 1, 2]
const other = [1, 2]
const m = new Map<number,number>()
let product = 1
for (let pass = 0; pass < 301; pass++) {
  for (const n of values) m.set(n, n + 1)
  for (const n of values) m.set(n, n - 4)
  for (const n of values) product *= m.get(n)!
}`
  const build = source => {
    writeFileSync(entry, source)
    return assertCode(entry)
  }
  const fast = build(example)
  assert.match(fast, /ts_runtime_integerKeys\(ts_values, true\)/)
  assert.match(fast, /ts_runtime_numberNegative\(value\)/)
  assert.match(fast, /ts_product \*= \(ts_loop_value_3 - 4.0\)/)
  assert.match(fast, /ts_numeric_region\(ts_product, ts_values\)/)
  assert.match(fast, /ts_runtime_mapGet\(ts_m, true\)/)
  for (const source of [
    example.replace('n - 4', 'Math.random()'),
    example.replace('of values) product', 'of other) product'),
    example.replace('of values) product', 'of values) { m.clear(); product').replace('get(n)!', 'get(n)! }'),
    example.replace('n - 4', 'pass + n'),
    example + '\nconst capture = () => m',
  ]) assert.doesNotMatch(build(source), /ts_runtime_integerKeys\(ts_values, true\)/)
})

test('AO05 fused stages share only the element binding and keep the accumulator distinct', t => {
  const entry = join(workspace(t), 'shared.ts')
  writeFileSync(entry, `const xs = [2,3,4]
const out = xs.map(n => n*n).filter(k => k%3 === 1).map(x => x-1).reduce((sum,v) => sum-v, 4)`)
  const code = assertCode(entry)
  const region = code.slice(code.indexOf('complete := true'), code.indexOf('if complete'))
  assert.match(region, /for ts_v in items/)
  assert.match(region, /ts_v := \(ts_v \* ts_v\)/)
  assert.match(region, /Mod\(ts_v, 3.0\)/)
  assert.match(region, /ts_sum := \(ts_sum - ts_v\)/)
})

test('AO07 only hoists numeric reductions on stable arrays and private copies', t => {
  const nested = assertCode(join(fixtures, 'array-invariants/main.ts'))
  assert.equal(nested.match(/ts_runtime_invariantNumbers\(ts_input/g)?.length, 2)
  const entry = join(workspace(t), 'invariant.ts')
  const program = `const xs = [2, 3, 4]
const extra = 6
let sum = 0
for (let j = 0; j < 7; j++) {
  const copy = xs.slice()
  const ys = copy.map((v, i, a) => {
    if (i === 0) a[1] = extra + v
    return v * 3
  })
  sum += ys.reduce((acc, v) => acc + v, 1)
}`
  function build(source) {
    writeFileSync(entry, source)
    return assertCode(entry)
  }
  const code = build(program)
  assert.match(code, /ts_runtime_invariantNumbers\(ts_xs\)/)
  assert.match(code, /ts_array_operand := ts_callback_2[\s\S]*while \(ts_j < 7\.0\)/)
  assert.match(code, /IsSet\(ts_extra\)/)
  assert.match(build('const a=[2,3]; let s=0; for(let j=0;j<4;j++) s+=a.reduce((x,y)=>x*y,1)'),
    /ts_runtime_invariantNumbers\(ts_a\)/)
  for (const change of [
    program.replace('extra + v', 'j + v'), program.replace('extra + v', 'sum + v'),
    program.replace('extra + v', 'Math.random()'), program.replace('a[1]', 'xs[1]'),
    program.replace('copy.map', 'xs.map'), program.replace('j < 7', 'j < 0'),
    program.replace('return v', 'sum++; return v'), program.replace('a[1]', 'a[j]'),
    program.replace('sum +=', 'xs.push(1); sum +='),
  ]) assert.doesNotMatch(build(change), /ts_array_operand/)
})

test('TS145 follows bound functions and cycles without interpreting literals or property names as roots', async () => {
  const { linkProgram, units } = await import('../dist/backend/runtime-linker.js')
  const script = { runtime: new Set(), statements: [], includes: [] }
  const helpers = [
    'ts_runtime_A() => ts_runtime_B.Bind()\nts_runtime_B() => ts_runtime_A()',
    'ts_runtime_Dead() => 0',
    'class ts_runtime_Base {\n}\nclass ts_runtime_Child extends ts_runtime_Base {\n    Run() => ts_runtime_A()\n}',
  ]
  const link = program => linkProgram(script, helpers.join('\n'), program)
  const output = link('f := TS_RUNTIME_CHILD()\nx := f.ts_runtime_Dead\ny := "ts_runtime_Dead()" ; ts_runtime_Dead').join('\n')
  assert.match(output, /class ts_runtime_Base/)
  assert.match(output, /ts_runtime_B\(\) => ts_runtime_A/)
  assert.doesNotMatch(output, /Dead/)
  assert.deepEqual(link(''), [])
  const startup = 'ts_runtime_Load() => 1\nts_runtime_Load()'
  assert.deepEqual(units(startup), [{ symbol: '', text: startup, uses: [] }])
})

test('TS145 uses scalar leaves only for closed collection graphs', t => {
  const entry = join(workspace(t), 'graph.ts')
  const build = source => {
    writeFileSync(entry, source)
    return assertCode(entry)
  }
  for (const source of [
    'const m = new Map<string,number>()',
    'const m = new Map<number,number>(); m.set(1,2); const n = m.get(1)',
    'const a = [1, 3, 5]; const b = a.map(x => x + 2)',
    'const a = [1, 3, 5]; const b = a.reduce((x,y) => x + y, 0)',
  ]) {
    const code = build(source)
    assert.ok(Buffer.byteLength(code) < 30000)
    assert.doesNotMatch(code, /ts_runtime_(?:installArrayPrototype|IntlLocale|RegExp|dynamicInvoke)\b/)
  }
  for (const source of [
    'function run(xs: number[]) { return xs.map(x => x*2) }',
    'const m = new Map<number,number>(); const a = [m]; m.get(1)',
    'const m = new Map<number,number>(); Object.defineProperty(m, "get", { value: () => 1 }); m.get(1)',
    'const a = [1, 2]; const b = a.map(x => x+1); Object.setPrototypeOf(a, null)',
    'const a = [1, 2]; const f = () => a; const b = a.map(x => x + 1)',
    'const a = [1, 2]; const k = "constructor"; Reflect.get(a, k); a.map(x => x+1)',
  ]) assert.match(build(source), /ts_runtime_installArrayPrototype/)
})

test('TS145 deployed bytes and source positions use the linked program', () => {
  const clock = readFileSync(join(fixtures, '../../benchmark/fixtures/clock.ahk'))
  for (const group of ['compute', 'compute-mixed', 'array-changing']) {
    const entry = join(fixtures, '../../benchmark/fixtures', group + '.ts')
    const code = assertCode(entry)
    assert.ok(Buffer.byteLength(code) + 3 + clock.length <= 100000, group)
    assert.doesNotMatch(code, /ts_runtime_(?:IntlLocale|RegExp|installArrayPrototype)\b/)
    const mapped = compile({ entry, sourceMap: true })
    assert.equal(mapped.code, code)
    const lines = code.split('\n')
    assert.ok(mapped.sourceMap.length > 10)
    for (const m of mapped.sourceMap) assert.ok(lines[m.generatedLine - 1]?.trim())
    assert.ok(mapped.sourceMap.some(m => lines[m.generatedLine - 1].includes('BenchReport(')))
  }
})

test('TS145 WebView host code keeps both message codecs reachable', () => {
  const code = assertCode(join(fixtures, 'webview/main.ts'))
  for (const name of ['encodeJavaScript', 'decodeJavaScript']) {
    assert.equal(code.match(new RegExp('^ts_runtime_' + name + '\\(', 'gm'))?.length, 1)
  }
})

test('TS145 preserves external AHK access to helpers and opaque includes', t => {
  const root = workspace(t)
  const entry = join(root, 'main.ts')
  const library = join(root, 'host.ahk')
  writeFileSync(entry, "import { ReadHost } from './host.ahk'; const m = new Map<number,number>(); m.set(1, ReadHost())")
  writeFileSync(join(root, 'host.d.ahk.ts'), 'export declare function ReadHost(): number')
  writeFileSync(library, 'ReadHost() => 1')
  assert.doesNotMatch(assertCode(entry), /ts_runtime_installArrayPrototype/)
  for (const source of ['ReadHost() => TS_RUNTIME_arraySize([1])', '#Include other.ahk\nReadHost() => Other()']) {
    writeFileSync(library, source)
    assert.match(assertCode(entry), /^ts_runtime_arraySize\(/m)
  }
})

test('TS145 host object operators are confined to opaque native boundaries', t => {
  const root = workspace(t)
  const entry = join(root, 'main.ts')
  const operators = 'function check(x: unknown, y: unknown) { return [!x, typeof x, x == null, x == y] }'
  writeFileSync(entry, operators)
  const code = assertCode(entry)
  for (const name of ['truthy', 'typeOfOperator', 'equalsNull', 'looseEqual'])
    assert.ok(code.includes('ts_runtime_' + name + '('), name)
  assert.doesNotMatch(code, /HTMLDDA/)
  writeFileSync(entry, "import { ReadHost } from './host.ahk'; check(ReadHost(), 1); " + operators)
  writeFileSync(join(root, 'host.d.ahk.ts'), 'export declare function ReadHost(): unknown')
  const host = join(root, 'host.ahk')
  writeFileSync(host, 'ReadHost() => 1')
  assert.doesNotMatch(assertCode(entry), /HTMLDDA/)
  for (const source of ['ReadHost() => ts_runtime_HTMLDDA()', '#Include other.ahk\nReadHost() => Other()']) {
    writeFileSync(host, source)
    const output = assertCode(entry)
    for (const name of ['truthy', 'typeOfOperator', 'equalsNull', 'looseEqual'])
      assert.match(output.match(new RegExp('^ts_runtime_' + name + '\\(.*?\\n}', 'ms'))?.[0] ?? '', /HTMLDDA/)
  }
})

test('TS145 native host trivia and literal data do not change the runtime closure', t => {
  const root = workspace(t)
  const entry = join(root, 'main.ts')
  const host = join(root, 'host.ahk')
  writeFileSync(entry, "import { ReadHost } from './host.ahk'; const value = !ReadHost()")
  writeFileSync(join(root, 'host.d.ahk.ts'), 'export declare function ReadHost(): unknown')
  const emit = source => {
    writeFileSync(host, source)
    return assertCode(entry)
  }
  const base = emit('ReadHost() => 1')
  assert.doesNotMatch(base, /HTMLDDA/)
  for (const prefix of ['; ts_runtime_ is a reserved prefix', ' /*\r\n#Include other.ahk\r\nts_runtime_null()\r\n */',
    'label := "ts_runtime_null()"', "label := 'ts_runtime_'", 'label := "a`" ; ts_runtime_"',
    'not_ts_runtime_null := 1', 'x := 1 ; TS_RUNTIME_null()']) {
    assert.equal(emit(prefix + '\nReadHost() => 1') === base, true, prefix)
  }
  for (const source of ['ReadHost() => ";" . TS_RUNTIME_null()', 'ReadHost() => %name%()',
    'ReadHost() => ts_runtime_null', '#IncludeAgain other.ahk', 'ReadHost() => "unterminated',
    '/*\nmissing end', 'ReadHost() => 1\0']) assert.match(emit(source), /^ts_runtime_arraySize\(/m)
})
