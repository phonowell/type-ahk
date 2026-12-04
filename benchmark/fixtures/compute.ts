import { BenchAssert, BenchNow, BenchReport } from './clock.ahk'

const values: number[] = []
for (let index = 0; index < 1000; index++) values.push(index)

let total = 0
let start = BenchNow()
for (let repeat = 0; repeat < 10; repeat++) {
  for (let index = 0; index < 50000; index++) total += index
}
const loopMs = BenchNow() - start
BenchAssert(total === 12499750000)

total = 0
start = BenchNow()
for (let repeat = 0; repeat < 30; repeat++) {
  total += values.map(value => value * 2).filter(value => value % 4 === 0)
    .reduce((sum, value) => sum + value, 0)
}
const arrayMs = BenchNow() - start
BenchAssert(total === 14970000)

const map = new Map<number, number>()
total = 0
start = BenchNow()
for (let repeat = 0; repeat < 30; repeat++) {
  map.clear()
  for (const value of values) map.set(value, value * 2)
  for (const value of values) total += map.get(value)!
}
const mapMs = BenchNow() - start
BenchAssert(total === 29970000)

BenchReport('loop-ms', loopMs)
BenchReport('array-ms', arrayMs)
BenchReport('map-ms', mapMs)
