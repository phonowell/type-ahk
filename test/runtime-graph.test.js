import { typedOperations } from '../dist/backend/typed-array-operations-runtime.js'
import { typedArrayOperations } from '../dist/typed-arrays.js'
import { inventory, probes, classMembers } from '../benchmark/class-methods.js'
import assert from 'node:assert/strict'
import { writeFileSync } from 'node:fs'
import { join } from 'node:path'
import { test } from 'node:test'
import { compile } from '../dist/index.js'
import { components, reachable } from '../dist/backend/runtime-graph.js'
import { installations, renderHelper } from '../dist/backend/runtime-linker.js'
import { registry, graphReport, cycleInventory, cycles, outputTrace } from '../benchmark/runtime-graph.js'
import { workspace } from './workspace-fixture.js'

test('TS146 condenses cycles in dependency order and records shortest introducers', () => {
  const nodes = new Map(Object.entries({ a: ['b', 'c'], b: ['a', 'd'], c: ['d'], d: ['e'], e: ['d'], f: ['f'] })
    .map(([symbol, uses]) => [symbol, { symbol, uses }]))
  const parents = reachable(nodes, ['a', 'c'])
  assert.equal(parents.get('d'), 'c')
  assert.equal(parents.get('a'), null)
  assert.ok(!parents.has('f'))
  assert.deepEqual(components(nodes), [
    { members: ['d', 'e'], dependencies: [] },
    { members: ['c'], dependencies: [0] },
    { members: ['a', 'b'], dependencies: [0, 1] },
    { members: ['f'], dependencies: [] },
  ])
})

test('TS148 forbids multi-declaration cycles in assembly and every template combination', () => {
  for (const [name, groups] of Object.entries(cycleInventory())) assert.deepEqual(groups, [], name)
  for (const closed of [false, true]) for (const limited of [false, true]) {
    const nodes = registry(closed, limited)
    for (const [trigger] of installations) graphReport(nodes, [trigger])
  }
  for (const [index, { dependencies }] of components(registry()).entries()) {
    assert.ok(dependencies.every(id => id < index))
  }
})

test('TS148 detects new edges inside unchanged components and generated callback references', () => {
  const nodes = new Map(['a', 'b', 'c'].map((symbol, i) =>
    [symbol, { symbol, owner: 'example', uses: ['bca'[i]], bytes: 1 }]))
  const before = cycles(nodes)
  nodes.get('a').uses.push('c')
  assert.notDeepEqual(cycles(nodes), before)
  const generated = ['ts_runtime_first', 'ts_runtime_second']
  const code = 'ts_runtime_first() => ts_runtime_second.Bind(1)\nts_runtime_second(x) {\n    return ts_runtime_first()\n}\n'
  const [cycle] = outputTrace()(code, generated).linkedCycles
  assert.deepEqual(cycle.generated, generated)
  assert.equal(cycle.internalEdges, 2)
  assert.equal(cycle.unexpected.length, 2)
})

test('TS146 primitive values, storage and array algorithms only depend downwards', () => {
  const closed = registry(true)
  const storage = [...closed.values()].filter(x => x.owner === 'collectionLeaves').map(x => x.symbol)
  const values = new Set(['primitivetonumeric', 'tostring', 'numberdivide', 'numberremainder', 'numberpower',
    'collectionkey', 'undefined', 'numerictext', 'null', 'numberconstant', 'numberstring', 'numberisnan',
    'numbernegative', 'numberisfinite', 'trimnumber', 'numericprefix', 'integertext', 'zeroes', 'bigadd',
    'bigmultiply'].map(name => 'ts_runtime_' + name))
  const shared = graphReport(registry(), values)
  assert.equal(shared.symbols.length, values.size)
  for (const x of shared.symbols) assert.ok(values.has(x.symbol), x.symbol)
  const base = graphReport(closed, storage)
  assert.ok(base.groups.every(group => group.members.length === 1))
  for (const x of base.symbols) assert.ok(values.has(x.symbol) || storage.includes(x.symbol), x.symbol)
  const operations = graphReport(closed, ['ts_runtime_arraypop', 'ts_runtime_arrayreverse',
    'ts_runtime_arrayshift', 'ts_runtime_arrayunshift'])
  assert.ok(operations.groups.every(group => group.members.length === 1))
  for (const x of operations.symbols) {
    assert.ok(values.has(x.symbol) || storage.includes(x.symbol) ||
      ['arrayMutation', 'arrayMethods'].includes(x.owner), x.symbol)
  }
})

test('TS146 bounded collection operations only pull in requested methods', t => {
  const entry = join(workspace(t), 'graph.ts')
  function build(source) {
    writeFileSync(entry, source)
    const output = compile({ entry })
    assert.ok(output.ok, JSON.stringify(output.diagnostics))
    return output.code
  }
  for (const expr of ['push(3)', 'pop()', 'shift()', 'reverse()']) {
    const code = build('const items = [1, 2]; items.' + expr)
    assert.ok(Buffer.byteLength(code) <= 5000, expr)
    assert.doesNotMatch(code, /ts_runtime_(?:installArrayPrototype|Intl|RegExp)/)
  }
  for (const source of [
    'const k = Math.random() ? "push" : "pop"; const b = [4]; b[k](1)',
    'const b = [3, 5]; const k = b.length ? "push" : "pop"; const alias = k; b[alias](1)',
  ]) {
    const code = build(source)
    assert.match(code, /return ts_runtime_arrayPush\b/)
    assert.match(code, /return ts_runtime_arrayPop\b/)
    assert.doesNotMatch(code, /ts_runtime_(?:arrayShift|arrayReverse|installArrayPrototype|Intl|RegExp)/)
    assert.ok(Buffer.byteLength(code) <= 30000)
  }
  const code = build('const m = new Map<number,number>(); m.set(3,5); m.get(3); m.has(3)')
  assert.ok(Buffer.byteLength(code) <= 5000)
  for (const source of [
    'let k: "pop" | "shift" = "pop"; const a=[1]; k="shift"; a[k]()',
    'function read(a:number[]) { return a.pop() }',
    'const a = [1]; Reflect.ownKeys(Array.prototype); a.pop()',
    'const a = [1]; Object.defineProperty(a,"pop",{value:()=>2}); a.pop()',
    'const a=[1]; const k = Math.random() ? "pop" : "reverse"; a[k]()',
    'const a=[1]; const f=()=>a; a.pop()',
  ]) assert.match(build(source), /ts_runtime_installArrayPrototype/)
  const fixture = compile({ entry: 'test/fixtures/finite-dispatch.ts' })
  assert.ok(fixture.ok && Buffer.byteLength(fixture.code) < 30000)
})

test('TS147 resolves functions independently of source modules and respects receiver protocols', async t => {
  const { linkProgram } = await import('../dist/backend/runtime-linker.js')
  const minimal = { includes: [], statements: [], runtime: new Set(), classKeys: new Map() }
  const linked = linkProgram(minimal, 'ts_runtime_classKeys() => Map()', 'f := ts_runtime_arrayPop').join('\n')
  assert.match(linked, /^ts_runtime_arrayPop\(/m)
  assert.match(linked, /^ts_runtime_arrayLikeLength\(/m)
  assert.doesNotMatch(linked, /^ts_runtime_arrayShift\(/m)
  const entry = join(workspace(t), 'methods.ts')
  function build(source) {
    writeFileSync(entry, source)
    const result = compile({ entry })
    assert.ok(result.ok, JSON.stringify(result.diagnostics))
    return result.code
  }
  const map = 'const m = new Map<number, number>(); '
  const empty = build(map)
  assert.doesNotMatch(empty, /ts_runtime_(?:privateMap|collectionKey|undefined)/)
  for (const [method, args] of [['get', '1'], ['set', '1,2'], ['clear', ''], ['has', '1'], ['delete', '1']]) {
    const code = build(map + 'm.' + method + '(' + args + ')')
    const retained = [...code.matchAll(/^ts_runtime_privateMap(\w+)\(/gm)].map(m => m[1].toLowerCase())
    assert.deepEqual(retained, [method])
  }
  for (const method of ['pop', 'shift', 'reverse', 'sort']) {
    const code = build('function take(values: number[]) { return values["' + method + '"]() }')
    const members = [...code.matchAll(/^ts_runtime_array(Pop|Shift|Reverse|Sort)\(/gm)].map(m => m[1].toLowerCase())
    assert.deepEqual(members, [method])
    assert.match(code, /ts_runtime_installArrayPrototype\(/)
    assert.match(code, /ts_runtime_arrayJoin\(/)
    assert.doesNotMatch(code, /ts_runtime_intl|UNICODE LICENSE/)
  }
  for (const source of [
    'function read(a:number[], key:number) { return a[key + 1] }',
    'function read(a:number[], key:number) { return a[key] }',
    'function read(a:number[], key:"pop"|"shift") { return a[key]() }',
    'const names = Object.getOwnPropertyNames(Array.prototype)',
  ]) {
    const code = build(source)
    assert.match(code, /ts_runtime_arrayShift\(/)
    assert.match(code, /ts_runtime_intlNumericString\(/)
  }
  const fixture = compile({ entry: 'test/fixtures/intrinsic-protocols.ts' })
  assert.ok(fixture.ok && Buffer.byteLength(fixture.code) < 250000)
  assert.match(fixture.code, /ts_runtime_arrayPop\(/)
  assert.doesNotMatch(fixture.code, /ts_runtime_arrayShift\(|ts_runtime_intl/)
})

test('TS147 protocol graph has no dependency on full method tables or locale data', () => {
  const nodes = registry(false, true)
  const graph = graphReport(nodes, ['ts_runtime_arraypop', 'ts_runtime_arrayshift', 'ts_runtime_arrayreverse'])
  assert.ok(graph.symbols.length <= 350 && graph.groups.every(g => g.members.length <= 200))
  for (const { symbol } of graph.symbols) assert.doesNotMatch(symbol, /^ts_runtime_(intl|unicodecase|arrayfilter|arraymap)/)
})

test('TS148 roots installers once in order and includes dependencies of installed methods', async () => {
  const { installationRoots, installations, linkProgram } = await import('../dist/backend/runtime-linker.js')
  const nodes = registry()
  const keys = 'ts_runtime_classKeys() => Map()'
  const script = { runtime: new Set(), statements: [] }
  for (const [trigger, install] of installations) {
    assert.ok(nodes.has(trigger) && nodes.has(install.toLowerCase()), install)
    const { startup, needed } = installationRoots(nodes, [trigger])
    assert.ok(startup.includes(install))
    assert.equal(new Set(startup).size, startup.length)
    const lines = linkProgram(script, keys, 'f := ' + trigger)
    assert.deepEqual(lines.filter(line => /^ts_runtime_install\w+\(\)$/.test(line)), startup.map(name => name + '()'))
    for (const name of startup) assert.ok(needed.has(name.toLowerCase()))
  }
  const { startup } = installationRoots(nodes, ['ts_runtime_snapshot'])
  assert.deepEqual(startup, [])
  const closed = linkProgram({ ...script, opaqueRuntime: true }, keys, '')
  assert.doesNotMatch(closed.join('\n'), /ts_runtime_jsModuleSource|type-ahk-js\.dll/)
  const all = [...new Set(installations.map(([, name]) => name + '()'))]
  assert.deepEqual(closed.slice(-all.length), all)
})


test('TS148 generic property access keeps brands without linking unrelated collection and regex algorithms', async () => {
  const { linkProgram } = await import('../dist/backend/runtime-linker.js')
  const program = { runtime: new Set(), statements: [] }
  const link = expr => linkProgram(program, 'ts_runtime_classKeys() => Map()', expr).join('\n')
  const protocol = link('ts_runtime_arrayPop(items)')
  assert.match(protocol, /class ts_runtime_KeyedStorage /)
  assert.match(protocol, /class ts_runtime_RegExpState /)
  assert.doesNotMatch(protocol, /class ts_runtime_(JSMap |RegExp extends )|ts_runtime_installCollections|ts_runtime_installRegExp\(/)
  for (const expr of ['ts_runtime_RegExp("a", "")', 'ts_runtime_regexpIntrinsic()', 'ts_runtime_RegExp(ts_runtime_regexpIntrinsic(), "")']) {
    assert.equal(link(expr).match(/^ts_runtime_installRegExp\(\)$/gm)?.length, 1)
  }
  assert.match(link('ts_runtime_JSMap()'), /^ts_runtime_installCollections\(\)$/m)
  const trace = outputTrace()
  const code = renderHelper(protocol) + '\nts_runtime_arrayPop(items)\n'
  const audit = trace(code, [])
  assert.ok(audit.startupBytes > 0 && audit.exclusive.ts_runtime_installArrayPrototype > 0)
  assert.ok(Object.values(audit.exclusive).reduce((a, b) => a + b, 0) <= audit.startupBytes)
  assert.throws(() => trace(code.replace(/^ts_runtime_installArrayPrototype\(\)$/m, ''), []), /Incorrect runtime startup/)
  assert.throws(() => trace(renderHelper(protocol) + '\n', []),
    /Incorrect runtime startup/)
})

test('TS149 activates only observable internationalization operations across modules', t => {
  const dir = workspace(t)
  function build(source) {
    const entry = join(dir, 'main.ts')
    writeFileSync(entry, source)
    const result = compile({ entry })
    assert.ok(result.ok, JSON.stringify(result.diagnostics))
    return result.code
  }
  const none = /^((class )?ts_runtime_intl\w+)|UNICODE LICENSE/im
  for (const source of [
    'const a = [1]; Reflect.get(a, "pop")',
    'const f = Array.prototype.pop; f.call([1])',
    'const a = [1]; Object.setPrototypeOf(a, null); a.pop()',
    'const x = { [Symbol.iterator]() { return [1][Symbol.iterator]() } }; Array.from(x)',
    'function read(a: number[], i: number) { return [a[-1], a[i++], a[i - 1]] }',
    'const c = Reflect["construct"]; c(Array, [1])',
    'const x = new Date(0).toISOString()',
    'const x = Object.keys.call(Object, { a: 1 })',
    'const x = Object.keys({ a: 3 }).join(",")',
    'const x = Array.from([1, 2]).slice(1).join("")',
    'const x = [Number("1").toFixed(2), BigInt(1).toString(), " x ".trim(), "localeCompare"]',
  ]) assert.doesNotMatch(build(source), none)
  writeFileSync(join(dir, 'helper.ts'), 'export const cmp = (a: string, b: string) => a["localeCompare"](b)')
  const compare = build('import { cmp } from "./helper.js"; cmp("a", "b")')
  assert.match(compare, /class ts_runtime_IntlCollator\b/)
  assert.doesNotMatch(compare, /class ts_runtime_Intl(?:NumberFormat|DateTimeFormat)\b/)
  for (const [ctor, other] of [['NumberFormat', 'DateTimeFormat'], ['DateTimeFormat', 'NumberFormat']]) {
    const code = build('const ns = Intl; const formatter = new ns.' + ctor + '("en")')
    assert.ok(code.includes('class ts_runtime_Intl' + ctor + ' '))
    assert.ok(!code.includes('class ts_runtime_Intl' + other + ' '))
    assert.doesNotMatch(code, /class ts_runtime_Intl(?:Segmenter|DisplayNames|Collator)\b/)
  }
  for (const source of [
    'const k = Math.random() ? "NumberFormat" : "Collator"; Reflect.get(Intl, k)',
    'const k = "NumberFormat"; Object.getOwnPropertyDescriptor(Intl, k)',
    'const k = "DateTimeFormat"; { const k = "NumberFormat"; new Intl[k]() }',
  ]) {
    const code = build(source)
    assert.match(code, /class ts_runtime_IntlNumberFormat\b/)
    assert.doesNotMatch(code, /class ts_runtime_IntlDateTimeFormat\b/)
  }
  const selected = compile({ entry: 'test/fixtures/intl-demand.ts' })
  assert.ok(selected.ok, JSON.stringify(selected.diagnostics))
  assert.match(selected.code, /class ts_runtime_IntlNumberFormat\b/)
  assert.doesNotMatch(selected.code, /class ts_runtime_IntlDateTimeFormat\b/)
  for (const source of [
    'function get(k: keyof typeof Intl) { return Intl[k] }',
    'const keys = Object.getOwnPropertyNames(Intl)',
    'function custom(Symbol: {iterator: keyof typeof Intl}) { return Intl[Symbol.iterator] }',
    'function reflect(k: string) { return Reflect.get(Intl, k) }',
    'const read = Reflect.get; read(Intl, "NumberFormat")',
    'let key = "NumberFormat"; Reflect.get(Intl, key)',
    'const f = Object.getOwnPropertyDescriptor; f(Intl, "NumberFormat")',
  ]) {
    const code = build(source)
    assert.match(code, /class ts_runtime_IntlDateTimeFormat\b/)
    assert.match(code, /class ts_runtime_IntlNumberFormat\b/)
  }
})

test('TS149 class inventory separates nested code, initializers and independently linked methods', () => {
  const body = 'class X {\n    field := 1\n    F() {\n        if true {\n            Hidden()\n        }\n    }\n    static G(*) => 1\n    H => 2\n}'
  assert.deepEqual(classMembers(body).map(([name]) => name), ['F', 'G', 'H'])
  const catalog = inventory()
  for (const item of catalog) {
    assert.ok(item.shellBytes >= 0, item.symbol)
    for (const method of item.methods) {
      assert.ok(method.callers.length, item.symbol + '.' + method.name)
      assert.ok(!item.core.some(core => core.name === method.name))
    }
  }
  const data = catalog.find(item => item.symbol === 'ts_runtime_regexpdata')
  const properties = data.core.find(m => m.name === 'OwnProperties')
  assert.ok(properties.callers.includes('ts_runtime_regexpdata.OwnDescriptor'))
  assert.ok(data.methods.find(m => m.name === 'DeleteProperty').callers.length)
  assert.ok(data.methods.find(m => m.name === 'DefineProperty').callers.includes('ts_runtime_trydefinedescriptor'))
  assert.ok(catalog.every(item => item.core.every(method => method.reason)))
  const collator = catalog.find(item => item.symbol === 'ts_runtime_intlcollator')
  assert.deepEqual(collator.core.map(m => m.name), ['__New', '__Delete'])
  assert.ok(collator.initializationBytes > 0)
  assert.ok(collator.methods.find(m => m.name === 'Compare').reads.includes('Handle'))
  assert.ok(collator.core[0].writes.includes('Handle'))
})

test('TS149 checks emitted methods for construction, reads, calls, reflection and unknown keys', () => {
  const rows = probes()
  const probe = (family, mode) => rows.find(row => row.family === family && row.mode === mode)
  const methods = (family, mode) => probe(family, mode).methods
  for (const row of rows) assert.equal(row.methods.length, new Set(row.methods).size)
  assert.ok(probe('Function', 'call').registrations.includes('functionCall'))
  assert.ok(!probe('Function', 'read').registrations.includes('functionCall'))
  assert.ok(probe('Function', 'unknown').registrations.includes('functionBind'))
  assert.ok(probe('Error', 'construct').registrations.includes('createError'))
  assert.deepEqual(methods('DataView', 'call'), ['DataView_CheckBounds', 'DataView_Read'])
  assert.ok(!methods('WeakMap', 'construct').includes('WeakCollection_Delete'))
  // Enumeration with an opaque prototype can retain unrelated families.
  // Both paths must expose the same methods on the actual receiver.
  const owners = {
    Map: ['JSMap', 'KeyedStorage', 'KeyedCollection'], Set: ['KeyedStorage', 'KeyedCollection'],
    WeakMap: ['WeakCollection'], ArrayBuffer: ['ByteBuffer', 'ArrayBuffer'],
  }
  for (const family of new Set(rows.map(row => row.family))) {
    const own = mode => methods(family, mode).filter(id => (owners[family] ?? [family]).includes(id.split('_')[0]))
    assert.deepEqual(own('reflect'), own('unknown'), family)
  }
  for (const mode of ['construct', 'read']) {
    assert.ok(methods('RegExp', mode).every(id => id === 'RegExpData_DefineProperty'))
  }
  assert.ok(methods('RegExp', 'exec').includes('RegExp_Exec'))
  assert.ok(!methods('RegExp', 'exec').includes('RegExp_Test'))
  assert.deepEqual(methods('RegExp', 'call'), [...methods('RegExp', 'exec'), 'RegExp_Test'])
  for (const [family, selected, fallback] of [
    ['IntlNumberFormat', ['Format', 'FormatValue', 'FormatNumber'], 'FormatRange'],
    ['IntlDateTimeFormat', ['Format', 'Read'], 'FormatRangeToParts'],
    ['IntlCollator', ['Compare'], 'ResolvedOptions'],
  ]) {
    assert.deepEqual(methods(family, 'construct'), [])
    assert.deepEqual(methods(family, 'call'), selected.map(name => family + '_' + name))
    assert.ok(methods(family, 'unknown').includes(family + '_' + fallback))
  }
  for (const [family, name] of [['TypedArray', 'TypedArray_Slice'], ['Map', 'KeyedCollection_ForEach'],
    ['Date', 'Date_SetTime'], ['DataView', 'DataView_Read'], ['ArrayBuffer', 'ByteBuffer_Slice'],
    ['Set', 'KeyedStorage_Clear'], ['WeakMap', 'WeakCollection_Delete']]) {
    assert.ok(!methods(family, 'read').includes(name))
    assert.ok(methods(family, 'call').includes(name))
    assert.ok(methods(family, 'unknown').includes(name))
  }
})

test('TS149 keeps ICU operations, symbol dispatch and receiver checks in linked output', t => {
  const entry = join(workspace(t), 'main.ts')
  writeFileSync(entry, 'const c = new Intl.Collator(); c.compare("a","b"); /a/[Symbol.match]("a")')
  const result = compile({ entry })
  assert.ok(result.ok, JSON.stringify(result.diagnostics))
  assert.match(result.code, /ucol_strcoll/)
  assert.match(result.code, /ts_runtime_IntlCollator_Compare\(self, left := unset, right := unset/)
  assert.match(result.code, /^ts_runtime_RegExp_Exec\(/m)
  assert.doesNotMatch(result.code, /CompareCore|FormatCore/)
})

test('TS149 direct typed array calls and subclass adapters use linked implementations', () => {
  const fixture = name => {
    const result = compile({ entry: 'test/fixtures/' + name + '/main.ts' })
    assert.ok(result.ok, JSON.stringify(result.diagnostics))
    return result.code
  }
  assert.match(fixture('byte-arrays'), /ts_runtime_TypedArray_Set\(ts_bytes, ts_runtime_TypedArray_Subarray\(/)
  assert.match(fixture('iterator-protocols'), /ts_runtime_TypedArray_Values\(ts_runtime_Uint8Array\(/)
  assert.doesNotMatch(fixture('number-special'), /^(?:class )?ts_runtime_intl/im)
  const weak = fixture('weak-collections')
  assert.match(weak, /^ts_runtime_WeakCollection_Store\(self, key, value\) \{(?:\n[ \t].*)*\n[ \t]+return self\n\}/m)
  const adapters = fixture('built-in-prototypes')
  assert.match(adapters, /"ts_member_exec", ts_runtime_regexpExec/)
  assert.match(adapters, /"ts_member_getTime", ts_runtime_Date_GetTime/)
  assert.match(fixture('intl'), /text := "this " \. name/)
})

test('TS149 finite demand excludes unrelated algorithms and constructor statics', t => {
  const entry = join(workspace(t), 'main.ts')
  function emit(expr) {
    writeFileSync(entry, 'export const result = ' + expr)
    const result = compile({ entry })
    assert.ok(result.ok, JSON.stringify(result.diagnostics))
    return result.code
  }
  assert.doesNotMatch(emit('new Uint8Array(2).length'), /Move\(target, source|case "copyWithin"|^ts_runtime_TypedArray_Move\(/m)
  assert.doesNotMatch(emit('new Uint8Array(2).every(x => x > 0)'), /^ts_runtime_typedSpeciesCreate\(/m)
  assert.match(emit('new Uint8Array(2).filter(x => x > 0)'), /^ts_runtime_typedSpeciesCreate\(/m)
  assert.match(emit('new Uint8Array(3).copyWithin(0, 1)'), /^ts_runtime_TypedArray_Move\(/m)
  assert.doesNotMatch(emit('new Date(0).getTime()'), /^ts_runtime_Date_ToISOString\(/m)
  assert.match(emit('JSON.stringify(new Date(0))'), /^ts_runtime_Date_ToISOString\(/m)
  assert.doesNotMatch(emit('new Intl.NumberFormat()'), /supportedLocalesOf|^ts_runtime_intlNumberFormatSupportedLocales\(/m)
  assert.match(emit('Intl.NumberFormat.supportedLocalesOf("en")'), /^ts_runtime_intlNumberFormatSupportedLocales\(/m)
})

test('TS149 typed callback variants close nested blocks and select species only for output views', () => {
  for (const key of typedArrayOperations) {
    const body = typedOperations(new Set([key]))
    let depth = 0
    for (const line of body.split('\n')) {
      if (/^ts_runtime_/.test(line)) assert.equal(depth, 0, key + ' ' + line)
      for (const brace of line.replace(/"[^"]*"/g, '').match(/[{}]/g) ?? []) {
        depth += brace === '{' ? 1 : -1
        assert.ok(depth >= 0, key)
      }
    }
    assert.equal(depth, 0, key)
    assert.equal(body.includes('ts_runtime_typedSpeciesCreate('), ['map', 'filter'].includes(key), key)
  }
})
