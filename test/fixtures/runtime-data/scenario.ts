export function runtimeData(): string {
  return [jsonCases(), jsonCoercion(), stringCases(), sortCases(), binaryCases()].join('\n')
}

function jsonCases(): string {
  const input = '{"b":[true,null,"中文\\u0000\\ud800"],"1":2,"b":[true,null,"中文\\u0000\\ud800"],"__proto__":3}'
  const order: string[] = []
  const parsed = JSON.parse(input, function (key, value: unknown) {
    order.push(key)
    return key === '0' ? undefined : key === '1' && value === 2 ? 8 : value
  }) as { b: unknown[]; [key: string]: unknown }
  const compact = JSON.stringify(parsed)
  const pretty = JSON['stringify'](parsed, ['__proto__', 'b', '1', 'b'], 2)
  const sparseReplacer = new Array<string>(3)
  sparseReplacer[1] = 'b'
  const filtered = JSON.stringify(parsed, sparseReplacer)
  const hooks: string[] = []
  const hooked = JSON.stringify({
    data: { toJSON(key: string) { hooks.push(key); return { a: NaN, b: Infinity, c: undefined } } },
  }, function (key, value: unknown) {
    hooks.push(key)
    return value
  })
  const cycle: { self?: unknown } = {}
  cycle.self = cycle
  let cyclic = false
  let syntax = 0
  try { JSON.stringify(cycle) } catch (error) { cyclic = error instanceof TypeError }
  for (const invalid of ['[1,]', '01', '"\\u12x4"', 'true0', '{"a":1,}', '[1e+]', '[-.5]', '[1.2.3]', '"raw\u0000null"']) {
    try { JSON.parse(invalid) } catch (error) { if (error instanceof SyntaxError) syntax++ }
  }
  return [compact, pretty, filtered, order.join('|'), hooks.join('|'), hooked, cyclic, syntax,
    Object.is(JSON.parse('-0'), -0), JSON.parse('1e400') === Infinity,
    JSON.stringify({ date: new Date(0) }), JSON.stringify('🌍'), JSON.stringify(undefined) === undefined,
    jsonStringSpans(), jsonReviverSemantics()].join('/')
}

function jsonReviverSemantics(): string {
  const fixed = JSON.parse('[1, 2]', function (key, value: number) {
    if (key === '0') Object.defineProperty(this, '1', { configurable: false })
    if (key === '1') return 22
    return value
  }) as number[]
  const arrayEvents: string[] = []
  const proxyArray: any = new Proxy([1, 2], {
    get(target, key, receiver) {
      if (String(key) === 'length' || String(key) === '0' || String(key) === '1')
        arrayEvents.push('get-' + String(key))
      return Reflect.get(target, key, receiver)
    },
    defineProperty(target, key, descriptor) {
      arrayEvents.push('define-' + String(key))
      return Reflect.defineProperty(target, key, descriptor)
    },
    deleteProperty(target, key) {
      arrayEvents.push('delete-' + String(key))
      return Reflect.deleteProperty(target, key)
    },
  })
  const arrayResult = JSON.parse('[0, 0]', function (key, value) {
    if (this === proxyArray) return key === '0' ? undefined : 5
    if (key === '0') this[1] = proxyArray
    return value
  }) as any[]
  const objectEvents: string[] = []
  const proxyObject: any = new Proxy({ a: 1, b: 2 }, {
    ownKeys(target) {
      objectEvents.push('keys')
      return Reflect.ownKeys(target)
    },
    getOwnPropertyDescriptor(target, key) {
      objectEvents.push('desc-' + String(key))
      return Reflect.getOwnPropertyDescriptor(target, key)
    },
    get(target, key, receiver) {
      objectEvents.push('get-' + String(key))
      return Reflect.get(target, key, receiver)
    },
    defineProperty(target, key, descriptor) {
      objectEvents.push('define-' + String(key))
      return Reflect.defineProperty(target, key, descriptor)
    },
  })
  const objectResult = JSON.parse('{"a":0,"b":0}', function (key, value) {
    if (this === proxyObject && key === 'a') return 7
    if (key === 'a' && this.b === 0) this.b = proxyObject
    return value
  }) as { a: number; b: any }
  Array.prototype[1] = 3
  let fallback: any
  try {
    fallback = JSON.parse('[1, 2]', function (key, value) {
      if (key === '0') delete this[1]
      return value
    })
  } finally {
    delete (Array.prototype as any)[1]
  }
  const objectTrace = objectEvents.join(',')
  const proxyA = proxyObject.a
  const proxyB = proxyObject.b
  return [fixed[0], fixed[1], arrayResult[0], arrayResult[1] === proxyArray,
    arrayEvents.join(','), objectResult.a, objectResult.b === proxyObject, proxyA, proxyB,
    objectTrace, fallback[0], fallback[1], fallback.hasOwnProperty('1')].join('/')
}

function jsonStringSpans(): string {
  const input = 'plain 中文'.repeat(20) + '"\\' + '\t🌍' + 'plain'.repeat(30)
  const serialized = JSON.stringify(input)
  const paired = JSON.parse('"head\\ud83c\\udf0d尾"')
  const lone = JSON.parse('"head\\ud800尾"')
  const dataWithSurrogates = JSON.parse('[' + JSON.stringify(serialized) + ',12.5e-2,"' + lone + '",5]')
  let rejected = false
  try { JSON.parse('"contains\ncontrol"') } catch (error) { rejected = error instanceof SyntaxError }
  return [JSON.parse(serialized) === input, paired === 'head🌍尾', JSON.stringify(lone), JSON.parse('"' + lone + '"') === lone, rejected,
    JSON.stringify(dataWithSurrogates)].join('|')
}

function stringCases(): string {
  if ("abcdef".substr(-3, 2) !== "de") throw new Error("relative substr")
  let evaluated = false
  try { ({} as { absent(): void }).absent() } catch (error) { evaluated = error instanceof TypeError }
  if (!evaluated) throw new Error("missing method")
  try { const zero = 0n; void (1n % zero) } catch (error) { if (!(error instanceof RangeError)) throw error }
  const flags = /([,-])|(;)/g
  flags.lastIndex = 3
  const separated = '甲,乙-丙;'.split(flags)
  const trace: string[] = []
  const pattern = /(?<key>[a-z])(\d)?/g
  pattern.lastIndex = 3
  const replaced = 'a1 b'.replaceAll(pattern, (whole, key: string, digit: string | undefined, at: number) => {
    trace.push([whole, key, digit, at].join('-'))
    return key.toUpperCase()
  })
  let nonGlobal = false
  try { 'a'.replaceAll(/a/, 'b') } catch (error) { nonGlobal = error instanceof TypeError }
  return [
    JSON.stringify(separated), flags.lastIndex, replaced, trace.join('|'), pattern.lastIndex,
    'a::'.split(':').join('|'), 'abc'.split('', 2).join('|'), 'abc'.split(undefined as unknown as string, 0).length,
    splitBoundaries(), stringSearchBoundaries(),
    'a🌍b'.split(/(?:)/u).join('|'), '🌍'.replaceAll(/(?:)/gu, '|'),
    'abcabc'.replaceAll('b', "$$<$&>$`-$'"), 'a1 b'.replaceAll(/(?<key>[a-z])(\d)?/g, '$<key>:$2:$01:$3'),
    'ABC'.replaceAll('b', '!'), nonGlobal, 'aa'.replaceAll('', 'x'),
  ].join('/')
}

function splitBoundaries(): string {
  return JSON.stringify([
    ''.split('a'), ''.split(''), '::a::::'.split('::'), 'ABaBaB'.split('aB'),
    'a::b::c'.split('::', 2), 'aaaaa'.split('aa', -1), 'a,b'.split(',', 2 ** 32),
    '🌍🌍x🌍'.split('🌍'), 'a\0,b\0,'.split(','), 'a\0b\0'.split('\0', 2),
    'x\uD800y'.split('\uD800'), 'a\0iΣ'.toUpperCase(), 'I 123\t\n'.toLowerCase(),
    '\uD800a'.toUpperCase(), '\uD800I'.toLowerCase(),
    ('α--'.repeat(512) + 'tail').replaceAll('--', ':').length,
    'a\0-a\0'.replaceAll('\0-', '#'), 'a\0-a\0'.replaceAll('a', 'A'),
    '\uFEFF \t\u2000\0x\uD800\u3000\r'.trim(), ' \u0085x\u200B '.trim(),
  ])
}

function stringSearchBoundaries(): string {
  const trace: string[] = []
  const delimiter = { toString() { trace.push('separator'); return '::' } }
  const limit = { valueOf() { trace.push('limit'); return 2 } }
  const fields = 'a::b::c'.split(delimiter as unknown as string, limit as unknown as number)
  'a::b'.split(delimiter as unknown as string, 0)
  const long = 'a'.repeat(8192) + '\0' + 'b'.repeat(8192)
  return JSON.stringify([
    fields, trace, String('a\0\uD800'), 'ababa'.lastIndexOf('aba', 0),
    'ababa'.lastIndexOf('aba', 1), 'ababa'.lastIndexOf('aba', 2),
    'xAyA'.lastIndexOf('a'), 'a'.lastIndexOf('ab'), '🌍x🌍'.lastIndexOf('🌍', 2),
    'a\0b\0b'.lastIndexOf('\0b', 2), 'a\uD800a'.lastIndexOf('\uD800'),
    long.lastIndexOf('a', 8192), 'a'.repeat(16384).lastIndexOf('z'), ''.lastIndexOf('a'),
  ])
}

function sortCases(): string {
  const items = [{ n: 1, id: 'a' }, { n: 0, id: 'b' }, { n: 1, id: 'c' }]
  const sorted = items.toSorted((a, b) => a.n - b.n)
  const sparse = [3, , undefined, 1]
  const dense = sparse.toSorted()
  const same = sparse.sort() === sparse
  const dynamic: any = [2, 10, 1]
  const changed = [3, 1, 2]
  changed.sort((a, b) => {
    changed.length = 0
    return a - b
  })
  let coerced = 0
  const mixed = ['z', { toString() { coerced++; return 'a' } }].sort()
  const binary = ['a\0z', 'a\0B', 'a'].sort()
  return [sorted.map(item => item.id).join(''), items.map(item => item.id).join(''),
    dense.join('|'), 3 in dense, sparse.join('|'), 3 in sparse, same, dynamic.sort().join('|'), changed.join('|'),
    ['中', '丁', 'z', 'a', 'Z'].sort().join(''), mixed[1] === 'z', coerced, binary[0], binary[1] === 'a\0B'].join('/')
}

function binaryCases(): string {
  const buffer = new ArrayBuffer(20)
  const bytes = new Uint8Array(buffer)
  const view = new DataView(buffer, 2, 16)
  view.setInt16(0, -256)
  view['setUint32'](2, 0xabcdef01, true)
  view.setFloat32(6, 1.5, false)
  view.setFloat64(8, -0, true)
  const signedZero = Object.is(view.getFloat64(8, true), -0)
  bytes[2] = 0x80
  let ranges = 0
  try { view.getInt32(13) } catch (error) { if (error instanceof RangeError) ranges++ }
  try { new DataView(buffer, -1) } catch (error) { if (error instanceof RangeError) ranges++ }
  const readView = new DataView(new SharedArrayBuffer(8))
  readView.setUint8(0, Infinity)
  readView.setInt8(1, 255)
  readView.setFloat32(2, NaN)
  return [view.buffer === buffer, view instanceof DataView, view.byteOffset, view.byteLength,
    view.getInt16(0), view.getUint32(2, true), view.getFloat32(6), signedZero, ranges,
    readView.getUint8(0), readView.getInt8(1), Number.isNaN(readView.getFloat32(2)),
    Array.from(bytes).join(','), wordByteOrders()].join('/')
}

function wordByteOrders(): string {
  const buffer = new ArrayBuffer(24)
  const view = new DataView(buffer, 1, 22)
  view.setInt16(1, -12345)
  view.setUint32(3, 0xfedcba98)
  view.setFloat64(7, -0)
  view.setFloat32(15, -1.25)
  return [
    view.getInt16(1), view.getUint16(1, true), view.getInt32(3), view.getUint32(3, true),
    Object.is(view.getFloat64(7), -0), view.getFloat64(7, true) > 0, view.getFloat32(15),
    Array.from(new Uint8Array(buffer)).join(','),
  ].join('|')
}

function jsonCoercion(): string {
  const keys = new Proxy(['b'], {})
  const array = [1, 2]
  Object.defineProperty(array, 1, { get() { return 5 } })
  const number = new Number(1)
  number.valueOf = () => 8
  return [JSON.stringify({ a: 1, b: 2 }, keys), JSON.stringify(new Proxy(array, {})), JSON.stringify(number)].join('/')
}
