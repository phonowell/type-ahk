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
  let series = 0.125
  for (let i = 0; i < 1027; i++) {
    series += i * 0.5
    series -= 0.25
  }
  return [privateFoldChecks(), sequenceChecks(), series, bounded(3.5, 20, 2.25), bounded(NaN, 7, 3), bounded(Infinity, 9, 2),
    Object.is(bounded(0, 0, 1), -0), reciprocal(0, 0), reciprocal(0, 1),
    fallback('2' as unknown as number, 3), readBytes(bytes, 0, bytes.length),
    lastByte(bytes, -1), lastByte(bytes, 0.5), lastByte(bytes, 3)].join('/')
}

function sequenceTotal(values: number[]): number {
  let value = 0.125
  for (let pass = 0; pass < 521; pass++) {
    for (const element of values) value += element * (pass + 1)
  }
  return value
}

function sequenceChecks(): string {
  const observed = [1, 2, 3]
  let reads = 0
  Object.defineProperty(observed, '1', { get() { reads++; return 5 } })
  const sparse = new Array<number>(3)
  sparse[0] = 1
  return [sequenceTotal([2.5, -3, 7]), sequenceTotal([]), sequenceTotal(observed), reads,
    sequenceTotal(sparse), sequenceTotal([Infinity, -Infinity, 0])].join('/')
}

function privateFold(values: number[]): number {
  const weights = new Map<number, number>()
  const other = weights
  let result = -0
  for (let pass = 0; pass < 347; pass++) {
    for (const x of values) other.set(x, x + 11)
    for (const x of values) weights.set(x, x * 3)
    for (const x of values) result += other.get(x)!
  }
  return result
}

function privateFoldChecks(): string {
  const observed = [1, 3, 6]
  let visits = 0
  Object.defineProperty(observed, '1', { get() { visits++; return 5 } })
  const observedResult = privateFold(observed)
  return [privateFold([2, 2, 7, -5, 0]), Object.is(privateFold([0, -0]), -0),
    Object.is(privateFold([-0, 0]), -0), Object.is(privateFold([]), -0), observedResult, visits].join('/')
}
