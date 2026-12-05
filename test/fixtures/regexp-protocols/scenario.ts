export function regexpProtocols(): string {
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
  return [...custom, ...status, replaced, captured, searchIndex, startAt, matches,
    flagsSeen, split.join('/')].join('|')
}
