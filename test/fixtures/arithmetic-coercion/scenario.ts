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
  return `${trace}${joined}/${product}/${numeric}/${big}/${shifted}/${scalar}/${absent}/${unary}/${target as string}/${failed.value}`
}
