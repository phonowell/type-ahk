class Methods {
  method(): unknown { return this }
  static method(): unknown { return this }
  *sequence(value: number): Generator<number> { yield value }
  static async *sequence(value: number): AsyncGenerator<number> { yield value }
}

export async function classMethodValues(): Promise<string> {
  const instance = new Methods()
  const method = instance.method
  const staticMethod = Methods.method
  const sequence = instance.sequence
  const asyncSequence = Methods.sequence
  const descriptor = Object.getOwnPropertyDescriptor(Methods.prototype, 'method')!
  const receiver = { label: 'borrowed' }
  return [
    instance.method() === instance, Methods.method() === Methods, method() === undefined, staticMethod() === undefined,
    method.call(receiver) === receiver, method === (instance as any).method, method === descriptor.value,
    staticMethod === (Methods as any).method, descriptor.enumerable,
    sequence(17).next().value, (await asyncSequence(29).next()).value,
  ].join('|')
}
