function bounded(value: number, limit: number, factor: number): number {
  let result = -0
  for (let step = 0; step < limit; step++) {
    if (step === 3) continue
    if (step > 16) break
    if (value !== value || step < value) result += step * factor
    else if (!(value <= step) || step === 0) result -= factor
    else result += value / (step + 1)
  }
  return result
}

function reciprocal(divisor: number, passes: number): number {
  let value = -0
  while (passes > 0) {
    value = divisor
    passes--
  }
  return 1 / value
}

function fallback(total: number, count: number): number {
  for (let index = 0; index < count; ++index) total += index
  return total
}

export function nativeNumeric(): string {
  return [bounded(3.5, 20, 2.25), bounded(NaN, 7, 3), bounded(Infinity, 9, 2),
    Object.is(bounded(0, 0, 1), -0), reciprocal(0, 0), reciprocal(0, 1),
    fallback('2' as unknown as number, 3)].join('/')
}
