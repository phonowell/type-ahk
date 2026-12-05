export function functionPrototypeInvocation(): string {
  function combine(this: { base: number }, first = 1, second = 2): number {
    return this.base + first * 10 + second
  }

  const receiver = { base: 100 }
  const call = Function.prototype.call
  const uncurried = call.bind(combine)
  const bound = combine.bind(receiver, 4)
  const boundMath = Math.max.bind(undefined, 7)
  const boundArray = Array.bind(null, 2) as unknown as typeof Array
  const descriptor = Object.getOwnPropertyDescriptor(Function.prototype, 'apply')!
  let rejects = false
  try {
    combine.apply(receiver, 123 as any)
  } catch (failure: any) {
    rejects = failure.constructor === TypeError
  }
  return [
    typeof Function.prototype, (Function.prototype as any)() === undefined,
    combine.call === call, call.name, call.length, descriptor.value === combine.apply,
    descriptor.writable, descriptor.enumerable, descriptor.configurable,
    combine.call(receiver, 3, 4), combine.apply(receiver, [, 6]), combine.apply(receiver, null as any),
    uncurried(receiver, 3, 8), bound(5), boundMath(3), boundMath.name, boundMath.length,
    Object.getPrototypeOf(boundMath) === Function.prototype, new boundArray().length, rejects,
  ].join('/')
}
