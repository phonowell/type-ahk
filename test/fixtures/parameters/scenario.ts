export function parameters(): string {
  let trace = ''
  function label(value: string): string {
    trace += value
    return value
  }
  const build = function recurse(
    depth: number, first = label('a'), second = first + label('b'), ...remaining: string[]
  ): string {
    if (depth > 0) return recurse(depth - 1, first, second, ...remaining)
    return second + (remaining.length === 0 ? '' : remaining[0])
  }
  const withDefault = build(1, undefined, undefined, 'c')
  const withArguments = build(0, 'D', 'E')
  function option(value?: string): string {
    return value ?? 'F'
  }
  const tuple: [string, string] = ['p', 'q']
  const values = ['r']
  function change(): string {
    values[0] = 'changed'
    return 's'
  }
  const list = [...tuple, ...values, change(), ...values]
  const args = (a: string, b: string, c: string, d: string): string => a + b + c + d
  const spreadCall = args(...tuple, 't', ...(['u'] as const))
  function required(first: string | undefined, second: string | undefined): string {
    return (first ?? 'missing') + ':' + (second ?? 'missing')
  }
  const callDynamically: any = required
  const omitted = callDynamically('present')
  return trace + '/' + withDefault + withArguments + option() + '/' +
    list[0] + list[1] + list[2] + list[3] + list[4] + '/' + spreadCall + '/' + omitted
}
