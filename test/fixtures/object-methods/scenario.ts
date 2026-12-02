export function objectMethods(): string {
  const describe = 'describe'
  const object = {
    value: 'a',
    [describe](mark: string): string {
      return this.value + mark
    },
    get label(): string {
      return '[' + this.value + ']'
    },
    set label(input: string) {
      this.value = input
    },
    plain: (input: string) => 'plain:' + input,
  }
  const initial = object[describe]('!')
  const snapshot = { ...object }
  object.label = 'b'
  function optional(present: boolean): typeof object | undefined {
    return present ? object : undefined
  }
  const fromOptional = optional(true)?.describe('+') ?? 'missing'
  const fromAbsent = optional(false)?.describe('+') ?? 'missing'
  return initial + '/' + object.describe('?') + '/' + object.label + '/' +
    snapshot.label + '/' + object.plain('ok') + '/' + fromOptional + '/' + fromAbsent
}
