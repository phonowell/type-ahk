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
    Object.getPrototypeOf(boundMath) === Function.prototype, new boundArray().length, rejects, functionLengths(), functionNames(),
  ].join('/')
}

function functionNames(): string {
  function declared() {}
  const arrow = () => 1
  const explicit = function original() {}
  const [fromArray = () => 2, FromClass = class {}] = [] as [(() => number)?, (typeof Native)?]
  const { other: fromObject = function* () {} } = {} as { other?: () => Generator }
  function defaults(value = function () {}) { return value.name }
  let assigned: (() => number) | undefined
  assigned ??= () => 3
  let evaluations = 0
  const symbol = Symbol('key')
  function key() { evaluations += 1; return symbol }
  const object = { [key()]: class {}, ['literal']() {}, get value() { return 1 } }
  const Custom = class { static name() { return 'custom' } }
  const Ordinary = class { static field = function () {}; [symbol]() {} }
  const descriptor = Object.getOwnPropertyDescriptor(arrow, 'name')!
  let rejected = false
  try { (arrow as any).name = 'reassigned' } catch (error) { rejected = error instanceof TypeError }
  const deleted = delete (assigned as any).name
  return [declared.name, declared.bind(null).name, arrow.name, explicit.name, fromArray.name, FromClass.name,
    fromObject.name, defaults(), assigned.name, deleted, Object.hasOwn(assigned, 'name'), evaluations, object[symbol].name,
    object.literal.name, Object.getOwnPropertyDescriptor(object, 'value')!.get!.name, Native.name, Native.method.name,
    Custom.name(), Ordinary.field.name, Ordinary.prototype[symbol].name, descriptor.value,
    descriptor.writable, descriptor.enumerable, descriptor.configurable, rejected].join(',')
}

class Native {
  constructor(_first: number, _second?: number) {}
  method(_first: number, _second = 0, ..._rest: number[]) {}
  static method(_first: number, _second?: number) {}
  get value() { return 1 }
}

function functionLengths(): string {
  function declared(this: { value: number }, _first: number, _second?: number) { return this.value }
  const arrow = ({ value }: { value: number }, next = 1) => value + next
  const record = { method(_first: number, _second: number, ..._rest: number[]) {} }
  const Key = 'computed'
  const Inline = class {
    constructor(_first: number, _second = 1) {}
    async *method(_first: number, _second: number,) { yield _first + _second }
    [Key](_first: number, _second?: number, _third?: number) {}
  }
  const method = Inline.prototype.method
  const descriptor = Object.getOwnPropertyDescriptor(method, 'length')!
  const discard = function (_first: number) {} as any
  const removed = delete discard.length && discard.length === 0 && !Object.hasOwn(discard, 'length')
  return [declared.length, declared.bind({ value: 1 }, 3).length, arrow.length, record.method.length,
    Native.length, Native.prototype.method.length, Native.method.length,
    Object.getOwnPropertyDescriptor(Native.prototype, 'value')!.get!.length,
    Inline.length, method.length, Inline.prototype[Key].length, descriptor.value, descriptor.enumerable,
    descriptor.writable, descriptor.configurable, Object.getOwnPropertyNames(method).includes('length'), removed].join(',')
}
