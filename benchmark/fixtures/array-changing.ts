import { BenchAssert, BenchNow, BenchReport, BenchSeed } from './clock.ahk'

const seed = BenchSeed()
const length = 257 + 17 * seed
const samples = new Array<number>(length)
let steady = 0
for (let i = 1; i < length; i++) {
  if ((i + seed) % 5 !== 0) {
    samples[i] = i - seed
    // Independent checksum excludes the two positions edited by the callback.
    if (i !== 2 && i !== 3) steady += 2 * (i - seed) + 1
  }
}
let expected = 0
for (let i = 1; i <= 16; i++) expected += i * (steady + 4 * (seed + i) + 12)

let total = 0
const start = BenchNow()
for (let pass = 1; pass <= 16; pass++) {
  samples[0] = seed + pass
  const copy = samples.slice()
  const mapped = copy.map((v, i, a) => {
    if (i === 0) {
      a[2] = v + 5
      delete a[3]
      a.push(19)
    }
    return 2 * v + 1
  })
  const value = mapped.reduce((sum, item) => sum + item, 0)
  total += pass * value
}
const elapsed = BenchNow() - start
BenchAssert(total === expected)
BenchReport('array-ms', elapsed)
