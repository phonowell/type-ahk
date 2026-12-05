export function regex(): string {
  const pattern = /(?<head>[a-z]+)(?:-([0-9]+))?/gi
  const first = pattern.exec('ABC-7 xyz')!
  const second = pattern.exec(first.input)!
  const matchIndex = pattern.lastIndex
  const reset = !pattern.test(first.input) && pattern.lastIndex === 0
  const sticky = /x/y
  sticky.lastIndex = 2
  const success = sticky.test('abx')
  const failure = !sticky.test('x') && sticky.lastIndex === 0
  const dot = /a.b/s.test('a\nb')
  const search = /\/ver=([^/]+)/
  const version = 'path/ver=42/end'.match(search)!
  const absent = 'path'.match(search) === null
  const letters = /(a)/g
  letters.lastIndex = 50
  const all = 'a-a'.match(letters)!
  const empty = '😃'.match(/(?:)/gu)!
  const global = /(?<letter>a)(\d)/gd
  global.lastIndex = 2
  const iterator = 'a0 a1 a2'.matchAll(global)
  global.lastIndex = 8
  const matchA = iterator.next().value!
  const matchB = iterator.next().value!
  const matchDone = iterator.next().done && iterator.next().done
  const unicodeOffsets = Array.from('😃'.matchAll(/(?:)/gu), match => match.index).join(',')
  let nonglobal = false
  try { 'a'.matchAll(/a/) } catch (error) { nonglobal = error instanceof TypeError }
  const stringIterator = '中😃'[Symbol.iterator]()
  const characters = [stringIterator.next().value, stringIterator.next().value,
    stringIterator.next().done, stringIterator.next().done].join(',')
  return `${first[0]}/${first.groups!.head}/${first[2]}/${second[2]}/${second.index}/${matchIndex}/${reset}/${success}/${failure}/${dot}/${pattern.flags}/` +
    `${version[1]}/${version.index}/${absent}/${all}/${all.index}/${letters.lastIndex}/${empty.length}/` +
    `${matchA[0]}/${matchA.groups!.letter}/${matchA.indices![0]![0]}/${matchB.index}/${matchDone}/` +
    `${global.lastIndex}/${unicodeOffsets}/${nonglobal}/${characters}|${prototypeMethods()}`
}

function prototypeMethods(): string {
  const pattern = /\p{Bidi_Mirrored}/gu
  const dynamic = pattern as any
  const test = RegExp.prototype.test
  const exec = RegExp.prototype.exec
  dynamic.lastIndex = '1'
  const matching = dynamic.test('x(') && dynamic.lastIndex === 2
  const direct = /12/.test(12 as any) && /undefined/.test(undefined as any)
  const flags = Object.getOwnPropertyDescriptor(RegExp.prototype, 'flags')!.get!
  const custom = { source: 'x', flags: 'g', global: true, dotAll: true,
    exec(input: string) { return input === '42' ? {} : null } }
  const identity = Object.getPrototypeOf(pattern) === RegExp.prototype && dynamic.test === test && dynamic.exec === exec
  let brand = false
  try { exec.call(custom as any, 'x') } catch (error) { brand = error instanceof TypeError }
  return [matching, direct, identity, brand, test.call(custom as any, 42 as any),
    flags.call(custom), RegExp.prototype.toString.call(custom), /x/i.toString(), constructorValues(), matchProtocols()].join('/')
}

function matchProtocols(): string {
  const receiver = { toString() { return 'coerced' } }
  const custom = {
    flags: 'g',
    [Symbol.match](value: unknown) { return this === custom && value === receiver ? 'match' : 'wrong' },
    [Symbol.matchAll](value: unknown) { return this === custom && value === receiver ? 'all' : 'wrong' },
  }
  const one = /a/[Symbol.matchAll]('aa')
  const overridden = { flags: 'i', exec(text: string) { return [text] } }
  const result = RegExp.prototype[Symbol.match].call(overridden as any, 'override')
  return [(String.prototype.match as any).call(receiver, custom), (String.prototype.matchAll as any).call(receiver, custom),
    'xaby'.match('ab')![0], Array.from('ab ab'.matchAll('ab' as any), item => item[0]).join(','),
    one.next().value![0], one.next().done, result![0]].join(',')
}

function constructorValues(): string {
  const native = RegExp
  const original = /a.b/gi
  original.lastIndex = 3
  const copy = new native(original)
  const same = native(original)
  const withFlags = new native(original, 'sdi')
  const raw = new native('a/b')
  const escaped = new native('\\u0061', 'u')
  const property = new RegExp('\\p{Script=Greek}', 'u')
  const flags = native[Symbol.species] === native && raw.constructor === native && copy instanceof native
  const rejects = (pattern: string, flags?: string) => {
    try { native(pattern, flags) } catch (error) { return error instanceof SyntaxError }
    return false
  }
  const objectPattern = { [Symbol.match]: true, source: 'ab', flags: 'i' }
  return [same === original, copy !== original, copy.lastIndex, original.lastIndex, withFlags.flags,
    withFlags.test('a\nb'), raw.source, escaped.test('a'), property.test('Ω'), new (native as any)().source,
    native(objectPattern as any).test('AB'), flags, native.name, native.length, rejects('('), rejects('', 'gg'),
    rejects('', 'uv'), rejects('', 'z')].join(',')
}
