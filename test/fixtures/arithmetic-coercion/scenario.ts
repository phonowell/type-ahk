type Result = string | number | bigint
function add(left: unknown, right: unknown): Result {
  // @ts-expect-error This helper exercises JavaScript coercion of arbitrary inputs.
  return left + right
}
function multiply(left: unknown, right: unknown): number {
  // @ts-expect-error This helper exercises JavaScript coercion of arbitrary inputs.
  return left * right
}
function numericOperators(left: unknown, right: unknown): string {
  // @ts-expect-error These operations exercise JavaScript coercion of arbitrary inputs.
  const difference = left - right
  // @ts-expect-error The operands reach the runtime numeric conversion.
  const quotient = left / right
  // @ts-expect-error The operands reach the runtime numeric conversion.
  const remainder = left % right
  // @ts-expect-error The operands reach the runtime numeric conversion.
  const power = left ** right
  return `${difference}/${quotient}/${remainder}/${power}`
}
function bits(left: unknown, right: unknown): number {
  // @ts-expect-error This helper exercises JavaScript coercion of arbitrary inputs.
  return left << right
}
function unsigned(left: unknown, right: unknown): number {
  // @ts-expect-error This helper exercises JavaScript coercion of arbitrary inputs.
  return left >>> right
}
function positive(value: unknown): number {
  // @ts-expect-error This helper exercises JavaScript coercion of arbitrary inputs.
  return +value
}
function negative(value: unknown): number | bigint {
  // @ts-expect-error This helper exercises JavaScript coercion of arbitrary inputs.
  return -value
}
function inverted(value: unknown): number | bigint {
  // @ts-expect-error This helper exercises JavaScript coercion of arbitrary inputs.
  return ~value
}

let trace = ''
function operand(label: string, result: Result) {
  trace += label + '/'
  return {
    [Symbol.toPrimitive](hint: string): Result {
      trace += hint + '-' + label + '/'
      return result
    },
  }
}

export function arithmeticCoercion(): string {
  trace = ''
  const joined = add(operand('left', 10n), operand('right', 'x'))
  const product = multiply(operand('three', 3), operand('four', '4'))
  const numeric = numericOperators('9', '2')
  const big = numericOperators(9n, 2n)
  const shifted = bits('0xF', true)
  const scalar = add(null, false)
  const absent = Number.isNaN(add(undefined, 2))
  const unary = positive('0b11') === 3 && negative(2n) === -2n && inverted(2n) === -3n &&
    inverted('4') === -5 && Number() === 0 && Number(10n) === 10 && Number.isNaN(Number(undefined))
  let target: unknown = operand('stored', 'old')
  // @ts-expect-error The compound assignment exercises a dynamically converted target.
  target += operand('replacement', 'new')
  const failed: { value: bigint | number } = { value: 3n }
  try {
    // @ts-expect-error The Number cannot be combined with the BigInt.
    failed.value += operand('mixed', 1)
  } catch {
    trace += 'mixed-error/'
  }
  try {
    positive(5n)
  } catch {
    trace += 'unary-error/'
  }
  try {
    unsigned(3n, 1n)
  } catch {
    trace += 'unsigned-error/'
  }
  return `${trace}${joined}/${product}/${numeric}/${big}/${shifted}/${scalar}/${absent}/${unary}/${target as string}/${failed.value}/${numericUpdates()}/${numericConstants()}/${conversionOrder()}`
}

function conversionOrder(): string {
  trace = ''
  const left = {
    valueOf(): symbol {
      trace += 'left/'
      return Symbol('left')
    },
  }
  const right = {
    valueOf(): number {
      trace += 'right/'
      throw new Error('The right conversion must not run')
    },
  }
  let error = ''
  try {
    multiply(left, right)
  } catch (caught) {
    error = (caught as Error).name
  }
  return trace + ':' + error
}

function numericConstants(): string {
  function divide(value: number): number { return value / 2 }
  function dynamicDivide(left: number, right: number): number { return left / right }
  function remainder(left: number, right: number): number { return left % right }
  let samples = ''
  for (const value of [7, Infinity, -Infinity, NaN, -0, 5e-324]) {
    const quotient = divide(value)
    samples += String(quotient) + ':' + Object.is(quotient, -0) + '/'
  }
  return samples + [
    Number.isNaN(divide(NaN)), divide(Infinity) === Infinity,
    Object.is(divide(-0), -0), Object.is(-4 % 2, -0), Object.is(-6 % 2, -0),
    1 / 0 === Infinity, -1 / 0 === -Infinity, Number.isNaN(0 / 0),
    dynamicDivide(-5e-324, -0) === Infinity, dynamicDivide(Infinity, -0) === -Infinity,
    dynamicDivide(-Infinity, 0) === -Infinity, Number.isNaN(dynamicDivide(NaN, -0)),
    Object.is(remainder(-0, 2), -0), Object.is(remainder(-0, Infinity), -0),
    Object.is(remainder(-8, -2), -0), remainder(5, -Infinity) === 5,
    Number.isNaN(remainder(NaN, 4)), Number.isNaN(remainder(2, NaN)),
    Number.isNaN(remainder(Infinity, 2)), Number.isNaN(remainder(2, -0)),
    remainder(5e-324, 1) === 5e-324, remainder(1e300, 3) === 0,
  ].join('/')
}

function numericUpdates(): string {
  let sum = 0.1
  for (let index = 0; index < 9; index++) sum += 0.1
  let wide = 9007199254740992
  for (let index = 0; index < 4; index++) wide += 1
  let zero = -0
  zero *= 2
  let value = 1
  const previous = value++
  const next = --value
  let changed = 0
  for (let index = 0; index < 2; index++) {
    changed += 1
    changed = 'x' as unknown as number
  }
  let captured = 2
  function rewrite(): void { captured = 'y' as unknown as number }
  rewrite()
  captured += 1
  let scaled = 0
  let replaced = 2
  for (const item of [0.25, 1.5]) {
    scaled += item * (next + 1)
    replaced += (replaced = 3, item * 2)
  }
  let ordered = 2
  const assigned = ordered * ((ordered = 4) + 3)
  const settings = {
    get factor(): number {
      ordered = 9
      return 2
    },
  }
  const accessed = ordered * (settings.factor + 1)
  let loopMixed = 0
  for (const item of [1, 2]) {
    loopMixed += item * 2
    loopMixed = 'z' as unknown as number
  }
  return [sum === 0.9999999999999999, wide === 9007199254740992, Object.is(zero, -0),
    previous === 1, next === 1, changed, captured, scaled, replaced, loopMixed, assigned, accessed, ordered].join('/')
}
