import assert from 'node:assert/strict'
import { writeFileSync } from 'node:fs'
import { join } from 'node:path'
import { test } from 'node:test'
import { compile } from '../dist/index.js'
import { workspace } from './workspace-fixture.js'

function compiler(t) {
  const dir = workspace(t)
  const entry = join(dir, 'main.ts')
  return (source, helper = '') => {
    writeFileSync(join(dir, 'helper.ts'), helper)
    writeFileSync(entry, source)
    const result = compile({ entry })
    assert.ok(result.ok, JSON.stringify(result.diagnostics))
    return result.code
  }
}

test('TS149 separates same-name binary operations and retains aliases and borrows', t => {
  const emit = compiler(t)
  for (const code of [
    emit('new Uint8Array(2).slice(1)'),
    emit('const x = new Int16Array(2); const y = x; y["slice"](1)'),
    emit('import { x } from "./helper.js"; x.slice()', 'export const x = new Float32Array(4)'),
    emit('const f = Uint8Array.prototype.slice; f.call(new Uint8Array(2))'),
  ]) {
    assert.match(code, /^ts_runtime_TypedArray_Slice\(/m)
    assert.doesNotMatch(code, /^ts_runtime_ByteBuffer_Slice\(/m)
  }
  const buffer = emit('new Uint8Array(4); new ArrayBuffer(4).slice(0)')
  assert.match(buffer, /^ts_runtime_ByteBuffer_Slice\(/m)
  assert.doesNotMatch(buffer, /^ts_runtime_TypedArray_Slice\(/m)
  const both = emit('const x = Math.random() ? new Uint8Array(1) : new ArrayBuffer(2); x.slice(0)')
  assert.match(both, /^ts_runtime_ByteBuffer_Slice\(/m)
  assert.match(both, /^ts_runtime_TypedArray_Slice\(/m)
})

test('TS149 separates strong and weak constructors, storage and dispatch', t => {
  const emit = compiler(t)
  const strong = emit('new Set<number>().clear()')
  assert.match(strong, /^ts_runtime_KeyedStorage_Clear\(/m)
  assert.doesNotMatch(strong, /class ts_runtime_JSWeak|^ts_runtime_WeakCollection_|"WeakMap", ts_runtime_JSWeakMap/m)
  const weak = emit('new WeakMap<object, number>().delete({})')
  assert.match(weak, /^ts_runtime_WeakCollection_Delete\(/m)
  assert.doesNotMatch(weak, /^ts_runtime_KeyedStorage_Delete\(|"Map", ts_runtime_JSMap/m)
  const pair = emit('new Set<number>().clear(); new WeakSet<object>().delete({})')
  assert.match(pair, /^ts_runtime_WeakCollection_Delete\(/m)
  assert.doesNotMatch(pair, /^ts_runtime_KeyedStorage_Delete\(/m)
  const mixed = emit('new Map().delete(0); new WeakMap().delete({})')
  assert.match(mixed, /^ts_runtime_KeyedStorage_Delete\(/m)
  assert.match(mixed, /^ts_runtime_WeakCollection_Delete\(/m)
})

test('TS149 dynamic keys expand a proven receiver without expanding unrelated tables', t => {
  const emit = compiler(t)
  const code = emit('const x = new Set(); export function read(k: string) { return Reflect.get(x, k) }')
  assert.match(code, /^ts_runtime_KeyedStorage_Clear\(/m)
  assert.doesNotMatch(code, /^ts_runtime_WeakCollection_Store\(|^class ts_runtime_Intl/m)
  const opaque = emit('new WeakMap(); new Set(); export function read(x: object, k: string) { return Reflect.get(x,k) }')
  assert.match(opaque, /^ts_runtime_WeakCollection_Delete\(/m)
  assert.match(opaque, /^ts_runtime_KeyedStorage_Delete\(/m)
})

test('TS149 isolates Intl methods and enumerates only the proven prototype', t => {
  const emit = compiler(t)
  const code = emit('new Intl.DateTimeFormat(); new Intl.NumberFormat().format(2)')
  assert.match(code, /^ts_runtime_IntlNumberFormat_Format\(/m)
  assert.doesNotMatch(code, /^ts_runtime_IntlDateTimeFormat_Format\(/m)
  const keys = emit('new WeakSet(); Reflect.ownKeys(Object.getPrototypeOf(new Set()))')
  assert.match(keys, /^ts_runtime_KeyedStorage_Clear\(/m)
  assert.doesNotMatch(keys, /^ts_runtime_WeakCollection_Delete\(/m)
  const changed = emit('const x = new Set(); Object.setPrototypeOf(x, WeakSet.prototype); export function f(k:string){return Reflect.get(x,k)}')
  assert.match(changed, /^ts_runtime_WeakCollection_Delete\(/m)
})

test('TS149 filters constructor tables and preserves shorthand constructor references', t => {
  const emit = compiler(t)
  const typed = emit('new Uint8Array(2).slice(0)')
  assert.doesNotMatch(typed, /"Int32Array", ts_runtime_Int32Array|"DataView", ts_runtime_DataView/)
  const both = emit('const ctors = { Set, WeakSet }; new ctors.Set(); new ctors.WeakSet()')
  assert.match(both, /"Set", ts_runtime_JSSet/)
  assert.match(both, /"WeakSet", ts_runtime_JSWeakSet/)
})

test('TS149 distinguishes numeric counters from reassigned property keys', t => {
  const emit = compiler(t)
  for (const kind of ['var', 'let']) {
    const code = emit('const x = new Uint8Array(3); for (' + kind + ' i=0; i<x.length; i++) x[i]=i')
    assert.doesNotMatch(code, /^ts_runtime_TypedArray_Slice\(/m)
  }
  const changed = emit('const x = new Uint8Array(3); for(let i=0;i<3;i++){i=Math.random();x[i]=1}')
  assert.match(changed, /^ts_runtime_TypedArray_Slice\(/m)
})

test('TS149 drops unreachable internal class operations and unused prototype installs', t => {
  const emit = compiler(t)
  const code = emit('new Uint8Array(2).slice(1)')
  assert.doesNotMatch(code, /^ts_runtime_defineLegacyAccessor\(|^ts_runtime_isView\(|"byteOffset", "ByteOffset"/m)
  const observed = emit('const v = new Uint8Array(2); ArrayBuffer.isView(v); v.byteOffset')
  assert.match(observed, /^ts_runtime_isView\(/m)
  assert.match(observed, /"byteOffset", "ByteOffset"/)
  const finite = compile({ entry: 'test/fixtures/branches/main.ts' })
  assert.ok(finite.ok)
  const intrinsic = code => code.match(/^class ts_runtime_IntrinsicFunction\b[^]*?^}/m)?.[0]
  assert.ok(intrinsic(finite.code))
  assert.doesNotMatch(intrinsic(finite.code), /^\s+Construct\(/m)
  assert.match(intrinsic(emit('Reflect.construct(Array, [])')), /^\s+Construct\(/m)
})

test('TS149 keeps RegExp symbol dispatch behind string methods', t => {
  const emit = compiler(t)
  for (const method of ['match', 'matchAll', 'replace', 'replaceAll', 'search', 'split']) {
    const code = emit(`'aba'.${method}(/a/g${method.startsWith('replace') ? ", 'b'" : ''})`)
    const protocol = method === 'replaceAll' ? 'replace' : method
    assert.ok(code.includes('"' + protocol + '", ts_runtime_regexp' + protocol[0].toUpperCase() + protocol.slice(1)), method)
    assert.match(code, /^ts_runtime_regexpBuiltinExec\(/m)
  }
})

test('TS149 global environments exposed by Function install every global constructor', t => {
  const emit = compiler(t)
  const code = emit('export const root = Function("return this;")(); new Uint8Array(1); new Set()')
  assert.match(code, /^ts_runtime_createGlobalObject\(/m)
  for (const pair of ['DataView', 'SharedArrayBuffer', 'Float32Array', 'BigInt64Array'])
    assert.ok(code.includes('"' + pair + '", ts_runtime_' + pair), pair)
  assert.match(code, /"WeakMap", ts_runtime_JSWeakMap/)
})

test('TS149 demand tracing preserves code and mappings including ICU fallback', async t => {
  const { default: ts } = await import('typescript')
  const { compileFromFiles } = await import('../dist/disk-compiler.js')
  const { bundleJavaScript } = await import('../dist/javascript-bundle.js')
  const entry = join(workspace(t), 'main.ts')
  for (const [source, relative] of [
    ['const upper = "hello".toUpperCase()', false],
    ['new Intl.RelativeTimeFormat("en").formatToParts(1, "day")', true],
    ['declare const key: keyof typeof Intl; Reflect.get(Intl, key)', true],
  ]) {
    writeFileSync(entry, source)
    const options = { entry, sourceMap: true }
    const plain = compile(options)
    assert.ok(plain.ok, JSON.stringify(plain.diagnostics))
    const traces = []
    const traced = compileFromFiles(options, ts.sys, bundleJavaScript, trace => traces.push(trace))
    assert.deepEqual(traced, plain)
    assert.equal(traces.length, 1)
    assert.equal(plain.code.includes('"ureldatefmt_openResult"'), relative)
    if (relative) {
      assert.match(plain.code, /^ts_runtime_IntlNumberFormat_FormatToParts\(/m)
      assert.match(plain.code, /^ts_runtime_IntlNumberFormat_Format\(/m)
    }
  }
})

test('TS149 only actual global references open the runtime boundary', t => {
  const emit = compiler(t)
  const suffix = '; const x = new Date().getTime()'
  const intl = /^(?:class )?ts_runtime_intl\w+/im
  for (const name of ['Proxy', 'Reflect', 'eval', 'globalThis']) {
    const quoted = emit('const o = { "' + name + '": 1 }' + suffix)
    assert.doesNotMatch(quoted, intl)
    assert.ok(emit('const o = { ' + name + ': 1 }' + suffix) === quoted, name)
    assert.doesNotMatch(emit('const o = { "' + name + '": 1 }; o.' + name + suffix), intl)
  }
  for (const name of ['Proxy', 'Reflect', 'globalThis']) {
    assert.doesNotMatch(emit('const ' + name + ' = 1; const o = { ' + name + ' }' + suffix), intl)
    assert.match(emit('const o = { ' + name + ' }' + suffix), intl)
  }
})

test('TS149 traces native includes separately from opaque hosts', async t => {
  const { default: ts } = await import('typescript')
  const { compileFromFiles } = await import('../dist/disk-compiler.js')
  const root = workspace(t)
  const entry = join(root, 'main.ts')
  writeFileSync(entry, "import { ReadHost } from './host.ahk'; const x = !ReadHost()")
  writeFileSync(join(root, 'host.d.ahk.ts'), 'export declare function ReadHost(): unknown')
  for (const [source, reason] of [['ReadHost() => 1', 'include'], ['ReadHost() => %name%()', 'opaque runtime']]) {
    writeFileSync(join(root, 'host.ahk'), source)
    const traces = []
    const result = compileFromFiles({ entry }, ts.sys, undefined, trace => traces.push(trace))
    assert.ok(result.ok)
    assert.deepEqual(traces, [{ reason }])
    assert.deepEqual(result, compile({ entry }))
  }
})
