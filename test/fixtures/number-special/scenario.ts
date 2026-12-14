function equal(left: unknown, right: unknown): boolean { return left == right }
function zero(): number { return 0 }

export function numberSpecial(): string {
  const positiveZero = zero()
  const negativeZero = -positiveZero
  const positive = 1 / positiveZero
  const negative = 1 / negativeZero
  const nan = positiveZero / negativeZero
  const zeros = Object.is(positiveZero, 0) && !Object.is(negativeZero, 0) &&
    Object.is(positiveZero / negative, -0) && Object.is(negativeZero % 3, -0) && negativeZero === 0
  const invalid = Number.isNaN(nan) && Number.isNaN(positive - positive) &&
    Number.isNaN(0 * positive) && Number.isNaN(1 % positiveZero)
  const power = positiveZero ** positiveZero === 1 &&
    Object.is(negativeZero ** 3, -0) && negativeZero ** -3 === Number.NEGATIVE_INFINITY &&
    Number.isNaN((-1) ** Infinity) && Number.isNaN((-2) ** 0.5) &&
    0.5 ** -Infinity === Number.POSITIVE_INFINITY
  const facts = Object.is(NaN, Number.NaN) && Object.is(nan, NaN) &&
    !Number.isFinite(positive) && Number.isFinite(0) && !Number.isFinite('1') &&
    !Number.isNaN('bad') && nan !== nan && !(nan <= 0) && !(nan >= 0) && !nan && !!positive
  const conversions = (positive | 0) === 0 && (nan | 0) === 0 && (~negative) === -1 &&
    equal(positive, '+Infinity') && equal(negative, '-Infinity') && equal(positive, '1e500') &&
    !equal(nan, 'NaN') && !equal(positive, 99n)
  const huge = 1e308 * 1e308
  return `${positive}/${negative}/${nan}/${negativeZero}/${huge}/${zeros}/${invalid}/${power}/${facts}/${conversions}/${numberMethods()}/${numericUpdates()}/${orderedNumberAccumulation()}/${decimalStrings()}/${reflectedFormats()}`
}

function reflectedFormats(): string {
  const value = 12.5
  const boxed = new Number(-12.5)
  class Quantity extends Number {}
  const quantity = new Quantity(31.5)
  const precision = value.toPrecision
  const radix = Number.prototype.toString
  const fixed = Object.getOwnPropertyDescriptor(Number.prototype, 'toFixed')!
  const exponential = Number.prototype.toExponential
  const calls: string[] = []
  const width = { valueOf() { calls.push('width'); return 2 } } as unknown as number
  let receiverRejected = false
  let radixRejected = false
  let fixedRejected = false
  try { precision.call(false, width) } catch (error) { receiverRejected = error instanceof TypeError }
  try { radix.call(NaN, Infinity) } catch (error) { radixRejected = error instanceof RangeError }
  try { fixed.value.call(Infinity, 101) } catch (error) { fixedRejected = error instanceof RangeError }
  const rounded = precision.call(boxed, width)
  return [
    precision === Number.prototype.toPrecision, value.toString === radix, fixed.value === value.toFixed,
    fixed.writable, fixed.configurable, fixed.enumerable, precision.name, precision.length,
    receiverRejected, radixRejected, fixedRejected, rounded, calls.join(','),
    value.toPrecision(undefined), (0).toPrecision(3), (-0).toPrecision(3), (123).toPrecision(2),
    (9.99).toPrecision(2), (0.000000999).toPrecision(1), (0.00000009).toPrecision(1),
    Infinity.toPrecision(width), exponential.call(boxed, 2), fixed.value.call(boxed, 2),
    quantity.toPrecision(3), radix.call(quantity, 16), Number.prototype.toPrecision(4),
    value.toString(2), boxed.toString(16), (255).toString(16.9), (35).toString(36),
    (0.1).toString(16), (0.5).toString(3), Number.MAX_VALUE.toString(16).slice(0, 20),
    Number.MIN_VALUE.toString(2).length,
  ].join(':')
}

function decimalStrings(): string {
  const safe = Number.MAX_SAFE_INTEGER
  return [-0, -safe, -1, 1200, safe, safe + 1, 1e20, 1e21, 0.25, NaN, Infinity]
    .map(value => String(value)).join(',')
}

function numberMethods(): string {
  const value = 1.005
  const tiny = 0.00000125
  let change = 6.25
  const saved = change.toFixed((change = 3, 1))
  const random = Math.random()
  const key = Symbol.for('runtime-test')
  const registry = key === Symbol.for('runtime-test') && Symbol.keyFor(key) === 'runtime-test' &&
    Symbol.keyFor(Symbol('runtime-test')) === undefined
  const math = Math.floor(-2.5) === -3 && Object.is(Math.ceil(-0.4), -0) &&
    Object.is(Math.trunc(-0.5), -0) && Math.round(1.5) === 2 && Object.is(Math.round(-0.5), -0) &&
    Math.sqrt(9) === 3 && Math.sin(0) === 0 && Math.cos(0) === 1 && Math.tan(0) === 0 &&
    Object.is(Math.abs(-0), 0) && random >= 0 && random < 1
  let invalid = false
  try { value.toFixed(101) } catch (error) { invalid = error instanceof RangeError }
  return `${saved}|${value.toFixed(2)}|${(1.25).toFixed(1)}|${(-0.005).toFixed(1)}|${(1e21).toFixed(2)}|` +
    `${tiny.toExponential()}|${(120).toExponential()}|${(9.99)['toExponential'](0)}|${(-0).toExponential(3)}|` +
    `${Number.POSITIVE_INFINITY.toExponential(101)}|${Number.MIN_VALUE.toExponential(4)}|${(1).toFixed(100)}|` +
    `${Number.MAX_VALUE.toExponential(3)}|${false['toString']()}|${'abc'.hasOwnProperty('length')}|` +
    `${'abc'.hasOwnProperty(1)}|${(1).hasOwnProperty('toFixed')}|${invalid}|${registry}|${math}`
}

function numericUpdates(): string {
  let value = -0
  const previous = value++
  value += (value = 20, 3)
  let converted = '2' as unknown as number
  converted += 1
  const text = String(converted)
  converted++
  let result = 0
  outer: for (let index = 0; index < 4; index++) {
    for (let inner = 0; inner < 4; inner++) {
      if (inner === 1) continue
      if (index === 1) continue outer
      result += index + inner
    }
  }
  return `${Object.is(previous, -0)}|${value}|${text}|${converted}|${result}`
}

function orderedNumberAccumulation(): string {
  function sum(start: number): number {
    for (let index = 2; index <= 101; ++index) start += index * 3
    return start
  }
  let zero = -0
  for (let index = 0; index < 1; index++) zero += index
  return `${sum(5)}|${sum(0.125)}|${sum(Number.MAX_SAFE_INTEGER - 1)}|${Object.is(zero, 0)}`
}
