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
    snapshot.label + '/' + object.plain('ok') + '/' + fromOptional + '/' + fromAbsent + '/' + receivers()
}

function buildHandler(label: string) {
  function describe(this: { value: string }, mark: string) {
    return this.value + label + mark
  }
  return { describe, same: describe === describe }
}

function receivers(): string {
  const first = buildHandler('a')
  const second = buildHandler('b')
  const record = {
    value: 'record',
    declared: first.describe,
    contextual: function(mark: string) { return this.value + mark },
    named: function recurse(this: { value: string }, depth: number): string {
      return depth > 0 ? recurse.call(this, depth - 1) : this.value
    },
  }
  class Tag {
    value = 'class'
    static build<T extends Tag>(this: new () => T, strings: TemplateStringsArray) {
      return new this().value + strings[0]
    }
  }
  return first.describe.call({ value: 'call' }, '!') + '/' + second.describe.call({ value: 'call' }, '!') + '/' +
    (record.declared!)('?') + '/' + (record.contextual)('+') + '/' + record.named(2) + '/' +
    `${first.same}|${first.describe === second.describe}|${(Tag.build)`!`}`
}
