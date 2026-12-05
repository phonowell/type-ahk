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

function readBytes(view: Uint8Array, begin: number, end: number): number {
  let total = 0
  for (let index = begin; index < end; index++) total += view[index]! * 3
  return total
}

function lastByte(view: Uint8Array, index: number): number {
  let result = 0
  for (let i = 0; i < 1; i++) result = view[index]!
  return result
}

export function nativeNumeric(): string {
  const bytes = new Uint8Array([240, 1, 15, 13, 90]).subarray(1, 4)
  return [bounded(3.5, 20, 2.25), bounded(NaN, 7, 3), bounded(Infinity, 9, 2),
    Object.is(bounded(0, 0, 1), -0), reciprocal(0, 0), reciprocal(0, 1),
    fallback('2' as unknown as number, 3), readBytes(bytes, 0, bytes.length),
    lastByte(bytes, -1), lastByte(bytes, 0.5), lastByte(bytes, 3)].join('/')
}
