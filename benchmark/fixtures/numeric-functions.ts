import { BenchAssert, BenchHold, BenchNow, BenchReport, BenchSeed } from './clock.ahk'

function energy(scale: number, count: number): number {
  let acc = -0
  for (let i = 0; i < count; ++i) {
    const value = i * scale - 2
    acc += value * value
  }
  return acc
}

function recurrence(value: number, count: number): number {
  let weight = 0
  for (let i = 0; i < count; ++i) {
    value = value * 0.875 + 3
    if (i < 5000 || value > 12) weight += value
  }
  return weight
}

function grid(rows: number, columns: number, gain: number): number {
  let acc = 0
  for (let row = 0; row < rows; row++) {
    for (let column = 0; column < columns; column++) {
      if (row === column) continue
      if (column > 400) break
      acc += (row - column) * gain
    }
  }
  return acc
}

function weightedBytes(view: Uint8Array, bias: number): number {
  let acc = 0
  for (let index = 0; index < view.length; index++) acc += view[index]! * (index + 1) + bias
  return acc
}

const input = BenchSeed()
let start = BenchNow()
const first = energy(input, 200000)
const cold = BenchNow() - start
start = BenchNow()
const energyResult = energy(input + 1, 200001)
const energyDuration = BenchNow() - start
BenchAssert(first > 0 && energyResult > first)

recurrence(input / 4, 10000)
start = BenchNow()
const recurrent = recurrence(input / 3, 180000)
const recurrentDuration = BenchNow() - start
BenchAssert(recurrent > 4300000 && recurrent < 4320000)

grid(490, 500, input)
start = BenchNow()
const gridResult = grid(500, 600, input)
const gridDuration = BenchNow() - start
BenchAssert(gridResult === input * 9924750)

BenchReport('cold-energy-ms', cold)
BenchReport('energy-ms', energyDuration)
BenchReport('recurrence-ms', recurrentDuration)
BenchReport('grid-ms', gridDuration)


const bytes = new Uint8Array(65536)
let expectedBytes = 0
for (let index = 0; index < bytes.length; index++) {
  const value = input + index % 7
  bytes[index] = value
  if (index >= 13 && index < 65500) expectedBytes += value * (index - 12) + input
}
const view = bytes.subarray(13, 65500)
weightedBytes(view, input)
start = BenchNow()
const weighted = weightedBytes(view, input)
const byteDuration = BenchNow() - start
BenchAssert(weighted === expectedBytes)
BenchReport('byte-scan-ms', byteDuration)
BenchHold()
