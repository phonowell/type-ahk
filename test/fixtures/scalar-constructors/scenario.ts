export function scalarConstructors(): string {
  const Numeric = Number
  const Logical = Boolean
  const number = new Numeric('26')
  const boolean = Reflect.construct(Logical, [0])
  const descriptor = Object.getOwnPropertyDescriptor(Numeric, 'MAX_VALUE')!
  let rejected = false
  try {
    Boolean.prototype.valueOf.call(number as any)
  } catch (error) {
    rejected = error instanceof TypeError
  }
  return [Numeric === Number, Logical === Boolean, Numeric('2'), Logical(0), Logical({}),
    number.valueOf(), number.toString(10), boolean.valueOf(), boolean.toString(),
    number instanceof Numeric, boolean instanceof Logical, Object(1) instanceof Number,
    Object.getPrototypeOf(number) === Number.prototype, Number.prototype.constructor === Numeric,
    Object.getPrototypeOf(boolean) === Boolean.prototype, Boolean.prototype.valueOf(),
    Numeric.parseInt === parseInt, Numeric.parseFloat === parseFloat, parseInt('10', 16),
    Numeric.isInteger(4), Numeric.isNaN(Numeric.NaN), Numeric.isFinite('4'), Numeric.isNaN.length,
    descriptor.value === Number.MAX_VALUE, descriptor.writable, descriptor.enumerable, descriptor.configurable, rejected].join('|')
}
