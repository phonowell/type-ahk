export function valueOperators(flag: boolean): string {
  let trace = ''
  function sideEffect(): string {
    trace += 's'
    return 'next'
  }
  let text: string | undefined = flag ? '' : undefined
  const left = text && sideEffect()
  const right = text || sideEffect()
  text ??= sideEffect()
  text ||= sideEffect()
  text &&= 'done'
  let score = 0
  const zeroText = '0'
  if (zeroText && !score && ['item']) score += 1
  score <<= 33
  score |= 8
  score ^= 1
  const bits = ~score
  const shifted = -1 >>> 1
  const opaque: unknown = flag ? 1 : false
  return trace + '/' + right + '/' + text + '/' +
    `${left}|${bits}|${shifted}|${typeof opaque}|${true}|${null}|${'😀'.length}|${0.1 + 0.2}`
}

declare global {
  interface SymbolConstructor {
    scenarioProperty: symbol
  }
}

function augmentedSymbol(): string {
  const prior = Symbol.scenarioProperty
  const key = Symbol('interop')
  Symbol['scenarioProperty'] = key
  class Interop {
    [key]() { return this.marker }
    marker = 'class'
  }
  function read(record: Record<symbol, () => string>) {
    return record[Symbol.scenarioProperty]()
  }
  const trace = String([prior === undefined, Symbol.scenarioProperty === key, read(new Interop() as unknown as Record<symbol, () => string>),
    read({ [key]() { return 'record' } })])
  Symbol.scenarioProperty = prior
  return trace
}

export function stringOperations(missing: boolean): string {
  const boxed = new String('abc')
  const maybe = missing ? undefined : boxed
  const text = ' A😀ba '
  const end = Number.POSITIVE_INFINITY
  const coercible = {
    label: 'custom',
    toString() { return this.label },
  }
  let changing = 'apple'
  const starts = changing.startsWith((changing = 'pear', 'a'))
  const readable: string | String = missing ? 'x' : boxed
  const binary: string = 'A\0B'
  const hi = '\u{D800}'
  const lo = `\u{DC00}`
  const interpolated = `before${binary}after`
  const otherBinary: string = 'A\0C'
  const equalBinary: unknown = binary
  let symbolError = ''
  let badRepeat = false
  try { 'x'.repeat(-1) } catch (error) { badRepeat = error instanceof RangeError }
  const opaque: unknown = Symbol('implicit')
  try {
    symbolError = `${opaque}`
  } catch (error) {
    symbolError = error instanceof TypeError ? 'TypeError' : 'other'
  }
  return `${typeof boxed}|${boxed instanceof String}|${typeof readable}|${boxed.length}|${boxed[1]}|` +
    `${boxed.valueOf()}|${maybe?.slice(-2)}|${String()}|${String(undefined)}|${String(boxed)}|` +
    `${String(Symbol('explicit'))}|${symbolError}|${coercible}|${[1, null, ['x']]}|${{}}|` +
    `${text['length']}|${text[50]}|${text.at(-2)}|${text.charAt(end)}|${text.charCodeAt(2)}|` +
    `${text.codePointAt(2)}|${text.codePointAt(3)}|${text.charCodeAt(-1)}|` +
    `${text.slice(2, -2)}|${text.substring(5, 1)}|${text.substring(-end, end)}|` +
    `${text.indexOf('😀')}|${text.indexOf('', end)}|${text.indexOf('a', 6)}|${text.includes('a')}|` +
    `${text.startsWith('a', 1)}|${text.endsWith('a', 6)}|${text.trim()}|${starts}|${(12).toString()}|${false.toString()}|` +
    `${binary.length}|${binary.charCodeAt(1)}|${binary[2]}|${interpolated.length}|${hi.charCodeAt(0)}|${lo.charCodeAt(0)}|${(hi + lo).codePointAt(0)}|` +
    `${binary !== otherBinary}|${equalBinary === otherBinary}|${binary.indexOf('\0B')}|${binary.includes('B')}|${binary.startsWith('A\0')}|${binary.endsWith('\0C')}|${augmentedSymbol()}|` +
    `${'😀'.repeat(2.9)}|${''.repeat(4)}|${badRepeat}|${'7'.padStart(5, 'abc')}|${'x'.padEnd(4, 'yz')}|${'x'.padEnd(3).length}|${binary.repeat(2).charCodeAt(4)}`
}

export function dateOperations(): string {
  const earlier = Date.now()
  const clock = new Date()
  const later = Date.now()
  const leap = new Date('2024-02-29T12:34:56.789+05:30')
  const beforeEpoch = new Date(-1)
  const expanded = new Date(-8640000000000000)
  const invalid = new Date(8640000000000001)
  let rejected = false
  try { invalid.toISOString() } catch (error) { rejected = error instanceof RangeError }
  const local = new Date(2000, 0, 2, 3, 4, 5, 6)
  const parsedLocal = new Date('2000-01-02T03:04:05.006')
  const rollover = new Date('2024-01-31T01:02:03.004Z')
  rollover.setUTCMonth(1)
  rollover.setUTCHours(25, 12)
  rollover.setUTCSeconds(-1, 250)
  const recovered = new Date(NaN)
  recovered.setUTCFullYear(4, 1, 29)
  const changed = new Date(2000, 0, 2)
  changed.setFullYear(2024, 1, 28)
  changed.setDate(29)
  changed.setHours(12, 34, 56, 78)
  const reset = new Date()
  const setTime = reset.setTime(-1)
  return `${clock instanceof Date}|${clock.getTime() >= earlier && clock.getTime() <= later}|` +
    `${Date.UTC(2017)}|${new Date(Date.UTC(99, 13, 0)).toISOString()}|${leap.toISOString()}|` +
    `${leap.getUTCFullYear()}|${leap.getUTCMonth()}|${leap.getUTCDate()}|${leap.getUTCHours()}|` +
    `${leap.getUTCMinutes()}|${leap.getUTCSeconds()}|${leap.getUTCMilliseconds()}|${leap.getUTCDay()}|` +
    `${new Date(leap).getTime() === leap.getTime()}|${beforeEpoch.toISOString()}|${expanded.toISOString()}|` +
    `${new Date('0000-01-01').toISOString()}|${new Date(Date.parse('2024-02-29')).toISOString()}|` +
    `${Number.isNaN(invalid.getTime())}|${invalid.toJSON()}|${rejected}|${local.valueOf() === parsedLocal.valueOf()}|` +
    `${rollover.toISOString()}|${rollover.toUTCString()}|${recovered.toISOString()}|${setTime}|${reset.toISOString()}|` +
    `${changed.getFullYear()}|${changed.getMonth()}|${changed.getDate()}|${changed.getDay()}|${changed.getHours()}|` +
    `${changed.getMinutes()}|${changed.getSeconds()}|${changed.getMilliseconds()}|${changed.getTimezoneOffset()}|` +
    `${changed.toDateString()}|${changed.toTimeString().slice(0, 17)}|${invalid.toDateString()}`
}

export function unicodeCaseOperations(): string {
  let 变量变量变量变量变量变量变量变量变量变量变量变量变量变量变量变量变量变量变量变量甲 = 1
  const 变量变量变量变量变量变量变量变量变量变量变量变量变量变量变量变量变量变量变量变量乙 = 7
  变量变量变量变量变量变量变量变量变量变量变量变量变量变量变量变量变量变量变量变量甲++
  return `${变量变量变量变量变量变量变量变量变量变量变量变量变量变量变量变量变量变量变量变量甲 + 变量变量变量变量变量变量变量变量变量变量变量变量变量变量变量变量变量变量变量变量乙}|${'Straße ﬃ 𐐨'.toUpperCase()}|${'İ 𐐀'.toLowerCase()}|${'Σ ΟΣ ΟΣΑ'.toLowerCase()}|` +
    `${'AΣ\u0301'.toLowerCase()}|${'AΣ\u0301B'['toLowerCase']()}|${new String('ß')['toUpperCase']()}`
}

export function sourceTextOperations() {
  function declared() { return 1 }
  const f = function named() { /* keep */ return  2 }
  const arrow = () => 3
  const record = { method() { return 4 } }
  const box = [declared, f, arrow, record.method]
  const identical = box[0] === declared
  return `${identical}|${declared}|${String(f)}|${arrow['toString']()}|${box[3]}|${box[1].toString()}`
}
