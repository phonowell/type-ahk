export function patterns(): string {
  let trace = ''
  function fallback(value: string): string {
    trace += value
    return value
  }
  const input: { title?: string; item: { size: number }; spare: string } = { item: { size: 8 }, spare: 'S' }
  const { title: name = fallback('A'), item: { size }, ...extras } = input
  const row: (string | null | undefined)[] = [null, 'ignore', undefined, 'rest']
  const [first = fallback('wrong'), , third = fallback('B'), ...tail] = row
  let assigned = 'before'
  let other = 'old'
  const result = ([assigned = fallback('C'), other] = [undefined, extras.spare])
  const fromParameter = ({ title = fallback('D') }: { title?: string }): string => title
  for (const [key, value] of [['x', 'X'], ['y', 'Y']]) {
    if (key === 'x') continue
    trace += value
  }
  return trace + '/' + name + (size === 8 && first === null ? '8' : '?') + (third ?? '?') + (tail[0] ?? '?') +
    '/' + assigned + other + result[1]! + fromParameter({})
}
