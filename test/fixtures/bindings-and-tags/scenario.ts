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
    '/' + value(true) + '/' + value(false) + '/' + capture()
}
