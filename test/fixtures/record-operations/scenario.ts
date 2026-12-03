export function recordOperations(): string {
  let trace = ''
  function key(value: string): string {
    trace += value
    return value
  }
  const source: Record<string, string> = { b: 'B', A: 'A' }
  function change(): string {
    source.b = 'later'
    return 'new'
  }
  const mixed: Record<string, string> = {
    '20': 'twenty', [key('a')]: 'a', ...source,
    [key('2')]: change(), ...source, b: 'final',
  }
  const copy = { ...source, [key('z')]: change() }
  for (const name in mixed) {
    trace += '/' + name
    if (name === 'a') delete mixed.A
  }
  return trace + '/' + mixed.b + '/' + copy.b + '/' +
    ('A' in mixed ? 'bad' : 'gone') + '/' + (mixed.A ?? 'missing') + '/' + spreadAndKeys()
}

function lookup<T extends Record<K, number>, K extends string>(object: T, name: K): number {
  return 1 + object[name]
}

function spreadAndKeys(): string {
  let trace = ''
  const tag = Symbol('tag')
  const dynamic: any = {
    [Symbol.toPrimitive](hint: string) { trace += hint + '/'; return tag },
  }
  const source: { ignored?: string; first: string } = {
    get first() { trace += 'get/'; delete source.ignored; return 'first' },
    ignored: 'obsolete',
  }
  const flag = trace.length > 0
  const list = ['item', , 'last']
  const result: Record<PropertyKey, unknown> = {
    [dynamic]: 'symbol', ...source, ...list, ...flag && { skip: true }, ...(() => 1),
  }
  const withMethod = { ...source, [dynamic]() { return this.first } } as
    typeof source & Record<PropertyKey, () => string>
  class WithKey { [dynamic]() { return 'method' } }
  const values = [result[dynamic], result[0], result[1], result[2], result.first, result.ignored, result.skip,
    withMethod[dynamic](), new WithKey()[dynamic](), lookup({ value: 4 }, 'value')]
  return trace + String(values)
}
