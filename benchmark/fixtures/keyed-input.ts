import { BenchAssert, BenchNow, BenchReport, BenchSeed } from './clock.ahk'
const seed = BenchSeed()
const entries: [number, string][] = []
const values: (number | undefined)[] = []
for (let i = 0; i < 2048; i++) {
  entries.push([i + seed, 'x' + (i % 19)])
  values.push(i % 1024)
}
delete values[17]
let size = 0
let first = ''
let start = BenchNow()
for (let round = 0; round < 16; round++) {
  const map = new Map(entries)
  size += map.size
  first = map.get(seed + round)!
}
BenchReport('map-constructor', BenchNow() - start)
BenchAssert(size === 32768 && first === 'x15')
size = 0
let hasHole = true
start = BenchNow()
for (let round = 0; round < 16; round++) {
  const set = new Set(values)
  size += set.size
  hasHole = hasHole && set.has(undefined)
}
BenchReport('set-constructor', BenchNow() - start)
BenchAssert(size === 16400 && hasHole)
