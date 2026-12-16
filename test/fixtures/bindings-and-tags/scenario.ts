export function bindingsAndTags(): string {
  let trace = ''
  let previous: TemplateStringsArray | undefined
  function tag(parts: TemplateStringsArray, first: string, second: string): string {
    const match = parts === previous ? '=' : '+'
    previous = parts
    return match + parts[0] + first + parts.raw[1] + second
  }
  function input(value: string): string {
    trace += value
    return value
  }
  function repeated(): string {
    return tag`\t${input('a')}\n${input('b')}`
  }
  function value(flag: boolean): string {
    const initial = typeof counter
    if (flag) {
      var counter: number | undefined = 3
    }
    var counter: number | undefined
    return initial + '/' + (counter ?? 0)
  }
  function capture(): number {
    const callbacks: (() => number)[] = []
    for (var i = 0; i < 2; i++) callbacks.push(() => i)
    return callbacks[0]() + callbacks[1]()
  }
  return repeated() + repeated() + '/' + trace + '/' + String.raw`\t${input('c')}` +
    '/' + value(true) + '/' + value(false) + '/' + capture() + '/' + objectPatterns() + '/' + templateObjects()
}

function templateObjects(): string {
  let strings: any
  function tag(value: any, ...substitutions: any[]): number {
    strings = value
    return substitutions.length
  }
  const count = tag`a\n${1}b`
  const raw = strings.raw
  const flags = (descriptor: PropertyDescriptor | undefined) => descriptor
    ? `${descriptor.writable}/${descriptor.enumerable}/${descriptor.configurable}` : 'missing'
  let rawWrite = false
  try { strings.raw = [] } catch (error) { rawWrite = error instanceof TypeError }
  let elementWrite = false
  try { strings[0] = 'x' } catch (error) { elementWrite = error instanceof TypeError }
  return [count, JSON.stringify(strings[0]), JSON.stringify(raw[0]), JSON.stringify(raw[1]),
    Array.isArray(raw), Object.isFrozen(strings), Object.isFrozen(raw),
    flags(Object.getOwnPropertyDescriptor(strings, 'raw')),
    flags(Object.getOwnPropertyDescriptor(strings, '0')),
    flags(Object.getOwnPropertyDescriptor(strings, 'length')),
    flags(Object.getOwnPropertyDescriptor(raw, '0')),
    rawWrite, elementWrite].join('/')
}

function objectPatterns(): string {
  let trace = ''
  const key = Symbol('kept')
  class Source {
    A = 4
    a = 8;
    [key] = 9
    get inherited() { trace += 'get'; return 7 }
  }
  const { inherited, a, ...rest } = new Source()
  const { 0: first, ...letters } = 'ab' as any
  function mark() { trace += 'key'; return 'a' }
  function rejects(source: any, empty: boolean): boolean {
    try {
      if (empty) { const {} = source }
      else { const { [mark()]: ignored } = source }
    } catch (error) { return error instanceof TypeError }
    return false
  }
  return [inherited, a, rest.A, rest[key], Object.hasOwn(rest, 'inherited'), Object.hasOwn(rest, 'a'),
    first, letters[1], rejects(null, true), rejects(undefined, false), trace].join(',')
}
