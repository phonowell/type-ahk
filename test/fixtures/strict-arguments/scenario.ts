export async function strictArguments(): Promise<string> {
  function capture(first = arguments.length, ...rest: unknown[]): unknown[] {
    const before = first
    first = 88
    const read = () => arguments[0]
    let poisoned = false
    try {
      void arguments.callee
    } catch (failure: any) {
      poisoned = failure.constructor === TypeError
    }
    const descriptor = Object.getOwnPropertyDescriptor(arguments, 'length')!
    const snapshot = Array.from(arguments)
    arguments[0] = 99
    return [before, first, read(), snapshot.length, snapshot.join(','), rest.length, poisoned, descriptor.enumerable]
  }

  function extra(value: unknown): number {
    return arguments.length + Number(value)
  }

  async function afterAwait(value = 8): Promise<number> {
    await Promise.resolve()
    return value + arguments.length
  }

  return [capture().join('/'), capture(undefined, 2, 3).join('/'),
    (extra as (...values: unknown[]) => number)(2, 3, 4), await afterAwait(), await afterAwait(undefined)].join('|')
}
