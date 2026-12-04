import { BenchAssert, BenchNow, BenchReport, BenchSeed } from './clock.ahk'

const seed = BenchSeed()
const items: number[] = []
for (let index = 0; index < 1024; index++) items.push(index + seed)

let total = 0
let start = BenchNow()
for (let repeat = 0; repeat < 80; repeat++) {
  for (const item of items) total += item * (repeat + 1)
}
const loopTime = BenchNow() - start
BenchAssert(total === (523776 + 1024 * seed) * 3240)

const sparse = new Array<number>(1024)
for (let index = 0; index < 1024; index++) {
  if (index % 4 !== 0) sparse[index] = items[index]!
}
total = 0
start = BenchNow()
for (let repeat = 0; repeat < 12; repeat++) {
  const current = sparse.slice()
  const mapped = current.map((value, index, source) => {
    if (index === 1) {
      source[4] = seed + 4
      delete source[5]
      source.push(-1)
    }
    return value + 1
  })
  total += mapped.reduce((sum, item) => sum + item, 0)
}
const arrayTime = BenchNow() - start
BenchAssert(total === 12 * (393215 + 768 * (seed + 1)))

const map = new Map<number | string, number>()
const alias = map
const keys = items.map(item => String(item))
total = 0
start = BenchNow()
for (let repeat = 0; repeat < 8; repeat++) {
  map.clear()
  for (let index = 0; index < 1024; index++) {
    map.set(items[index]!, 1)
    alias.set(keys[index]!, 2)
  }
  for (let index = 0; index < 1024; index++) {
    total += map.get(items[index]!)! + map.get(keys[index]!)!
  }
  for (let index = 0; index < 1024; index += 2) alias.delete(keys[index]!)
  total += map.size
}
const mapTime = BenchNow() - start
BenchAssert(total === 36864)

BenchReport('loop-ms', loopTime)
BenchReport('array-ms', arrayTime)
BenchReport('map-ms', mapTime)
