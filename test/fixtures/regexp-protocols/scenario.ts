export function regexpProtocols(): string {
  if (/\u212a/i.test('K') || !/\u212a/iu.test('K') || !/[\u0390]/iu.test('\u1fd3'))
    throw new Error('case folding')
  if (new RegExp('a{' + Number.MAX_SAFE_INTEGER + '}').test('a')) throw new Error('large quantifier')
  const backwards = /(?<=(?<pair>[ab]){2})c/d.exec('abc')
  if (backwards?.groups?.pair !== 'a' || backwards.indices?.[1]?.[0] !== 0) throw new Error('backwards capture')
  if (/(a?b??)*/.exec('ab')?.[0] !== 'ab') throw new Error('empty iteration')
  if (/(?<=([abc]+)).\1/.test('abcdbc')) throw new Error('atomic lookbehind')
  for (const escaped of ['B', 'k', String.fromCharCode(0)]) {
    try {
      new RegExp('[\\' + escaped + ']', 'u')
      throw new Error('invalid Unicode class escape')
    } catch (error) {
      if (!(error instanceof SyntaxError)) throw error
    }
  }
  const legacy = new RegExp('[\\c_]')
  const controlPattern = '[\\c7]'
  if (!legacy.test('\x1f') || !new RegExp(controlPattern).test('\x17') ||
      !new RegExp('(a)\\1\\2').test('aa\x02') || !new RegExp('\\p\\8').test('p8'))
    throw new Error('legacy pattern escapes')
  const receiver = { toString() { return 'converted' } }
  const searcher = {
    [Symbol.search](input: unknown) { return input === receiver ? 42 : -1 },
  }
  const separator = {
    [Symbol.split](input: unknown, limit: number) { return [input === receiver, limit] },
  }
  const replacer = {
    [Symbol.replace](input: unknown, replacement: unknown) { return [input === receiver, replacement].join('/') },
  }
  const custom = [
    String.prototype.search.call(receiver as any, searcher),
    String.prototype.split.call(receiver as any, separator as any, 2).join('/'),
    String.prototype.replace.call(receiver as any, replacer as any, 'new' as any),
    String.prototype.replaceAll.call(receiver as any, replacer as any, 'all' as any),
  ]

  const search = RegExp.prototype[Symbol.search]
  const pattern = { lastIndex: -0, exec(input: string) { this.lastIndex = 9; return { index: input.length } } }
  const status = [search.call(pattern as any, 'abc'), Object.is(pattern.lastIndex, -0)]
  const replacement = RegExp.prototype[Symbol.replace]
  const synthetic = {
    flags: '',
    exec() { return { 0: 'b', 1: 'capture', index: 1, length: 2, groups: { chosen: 'named' } } },
  }
  const replaced = replacement.call(synthetic as any, 'abc', '[$&:$1:$<chosen>]' as any)
  const captured = 'x12y'.split(/(\d+)/).join('/')
  const positioned = /b/g
  positioned.lastIndex = 2
  const searchIndex = 'abab'.search(positioned)
  const startAt = positioned.lastIndex
  const matches = [...'abab'.matchAll(positioned)].map(match => match.index).join('/')

  let flagsSeen = ''
  function Species(_pattern: unknown, flags: string): RegExp {
    flagsSeen = flags
    return /,/y
  }
  const splitter = {
    constructor: { [Symbol.species]: Species },
    flags: 'u',
  }
  const split = RegExp.prototype[Symbol.split].call(splitter as any, 'a,b,c', 2)
  return [/^.$/msu.test("\ud800"), /^.$/m.test("ab\u2028x"), "\ud834\udf06".match(/^|\udf06/ug)?.length, ...custom, ...status, replaced, captured, searchIndex, startAt, matches,
    flagsSeen, split.join('/'), regexpProperties(), subclassReads(), recompile(), captureNames(), dynamicPatterns()].join('|')
}

function captureNames(): string {
  const pattern = /(?<é>a)\k<é>(?<__proto__>b)/d
  const match = pattern.exec('aab')!
  const groups = match.groups!
  const indices = match.indices!.groups!
  const descriptor = Object.getOwnPropertyDescriptor(groups, 'é')
  const copied = new RegExp(pattern).exec('aab')!
  return [
    match[0], groups['é'], groups.__proto__, Object.getPrototypeOf(groups) === null,
    Object.getPrototypeOf(indices) === null, indices['é'] === match.indices![1],
    descriptor?.writable, descriptor?.enumerable, descriptor?.configurable,
    copied.groups?.['é'], 'aab'.replace(pattern, '$<__proto__>$<é>'),
  ].join('/')
}

function dynamicPatterns(): string {
  function build(source: string, flags = '') { return new RegExp(source, flags) }
  const alternatives = build('[]|[^]x').exec('😁x')!
  const pair = /(.)(.)/d.exec('😁')!
  const unicode = build('[]|[^]x', 'u').exec('😁x')!
  const escaped = build('^\\u0061\\s$', 'u').test('a\u2028')
  const multiline = build('^x$', 'm').test('a\u2029x\u2028b')
  const singleLine = build('^a.b$').test('a\u2028b')
  const identity = build('\\Z').test('Z')
  let syntax = ''
  for (const source of [']', 'a{', '\\x', '[\\1]', '\\Z']) {
    try { build(source, 'u') } catch (error) { syntax += error instanceof SyntaxError ? 's' : '?' }
  }
  return [
    alternatives.index, alternatives[0].charCodeAt(0), alternatives[0].length,
    pair[1]!.charCodeAt(0), pair[2]!.charCodeAt(0), pair.indices![2]!.join(','), unicode[0],
    escaped, multiline, singleLine, identity, syntax,
  ].join('/')
}

function recompile(): string {
  const regex = /before/g as any
  const alias = regex
  const replacement = /[a-z]+/dgiu
  Object.defineProperty(replacement, 'source', { get() { throw new Error('source') } })
  regex.lastIndex = 12
  const returned = regex.compile(replacement)
  const reset = regex.lastIndex === 0
  const matched = alias.exec('ABC')
  let rejected = 0
  try { regex.compile(replacement, '') } catch (error) { if (error instanceof TypeError) rejected++ }
  try { regex.compile('[') } catch (error) { if (error instanceof SyntaxError) rejected++ }
  class Derived extends RegExp {
    replaceText(text: string) { return super[Symbol.replace](text, 'z') }
  }
  if ((Derived[Symbol.species] as unknown) !== Derived) throw new Error('inherited species')
  if (new Derived('x', 'g').replaceText('xx') !== 'zz') throw new Error('inherited replacement')
  const subclass = new Derived('x')
  const subclassUpdated = regex.compile.call(subclass, 'after') === subclass && subclass.test('after')
  Object.defineProperty(regex, 'lastIndex', { writable: false })
  try { regex.compile('changed', 'i') } catch (error) { if (error instanceof TypeError) rejected++ }
  return [returned === alias, reset, matched[0], matched.indices[0].join(','), regex.source, regex.flags,
    regex.lastIndex, regex.compile.length, rejected, subclassUpdated].join(':')
}

function regexpProperties(): string {
  const pattern = /a/g
  const token = Symbol()
  let observed = ''
  Object.defineProperty(pattern, 'label', {
    get() { return this === pattern ? 'own' : 'other' },
    set(value: string) { observed = (this === pattern ? 'own-' : 'other-') + value },
    configurable: true,
  })
  const property = Reflect.get(pattern, 'label')
  const borrowed = Reflect.get(pattern, 'label', {})
  Reflect.set(pattern, 'label', 'text', {})
  Object.defineProperty(pattern, token, { value: 9, enumerable: true })
  const present = Reflect.has(pattern, token)
  const keys = Reflect.ownKeys(pattern).map(key => key === token ? 'symbol' : String(key)).join('/')
  const deleted = Reflect.deleteProperty(pattern, 'label')
  const locked = Reflect.defineProperty(pattern, 'lastIndex', { writable: false, value: 0 })
  const write = Reflect.set(pattern, 'lastIndex', 1)
  const removeIndex = Reflect.deleteProperty(pattern, 'lastIndex')
  let failed = false
  try { pattern.exec('a') } catch (error) { failed = error instanceof TypeError }
  const clone = /b/
  Object.defineProperty(clone, 'lastIndex', { value: { valueOf() { observed += '/index'; return 1 } } })
  clone.test('b')
  Object.freeze(pattern)
  return [property, borrowed, observed, present, keys, deleted, locked, write, removeIndex,
    failed, pattern.lastIndex, Object.isFrozen(pattern)].join(',')
}

function subclassReads(): string {
  class Pattern extends RegExp {
    marker = 17
    get label(): number { return this.marker }
    describe(): number { return this.marker }
  }

  const pattern = new Pattern(/x/)
  const receiver = new Pattern(/y/)
  receiver.marker = 23
  const method = Reflect.get(pattern, 'describe')
  const before = [
    Reflect.get(pattern, 'marker'), Reflect.get(pattern, 'marker', pattern), Reflect.get(pattern, 'marker', receiver),
    Reflect.get(pattern, 'label'), Reflect.get(pattern, 'label', receiver), Reflect.get(pattern, 'source', receiver),
    typeof method, method === Reflect.get(pattern, 'describe', receiver),
  ]
  Object.defineProperty(pattern, 'label', { get() { return this === receiver ? 'own' : 'target' } })
  return [...before, Reflect.get(pattern, 'label'), Reflect.get(pattern, 'label', receiver)].join(',')
}
