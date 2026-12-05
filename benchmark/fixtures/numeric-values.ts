import { BenchAssert, BenchNow, BenchReport, BenchSeed } from './clock.ahk'

const seed = BenchSeed()
let dividend = seed
let sum = 0
let start = BenchNow()
for (let i = 0; i < 50000; i++) {
  sum += dividend % 8
  dividend++
}
BenchReport('remainder', BenchNow() - start)
BenchAssert(sum === 175000)

function divide(left: number, right: number): number { return left / right }
const zero = seed - seed
let checked = 0
start = BenchNow()
for (let i = 0; i < 50000; i++) {
  if (divide(seed, zero) === Infinity) checked++
  if (divide(-seed, zero) === -Infinity) checked++
  if (Number.isNaN(divide(zero, zero))) checked++
  if (Object.is(-seed % seed, -0)) checked++
}
BenchReport('exceptional', BenchNow() - start)
BenchAssert(checked === 200000)
