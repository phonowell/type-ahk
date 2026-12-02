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
    ('A' in mixed ? 'bad' : 'gone') + '/' + (mixed.A ?? 'missing')
}
