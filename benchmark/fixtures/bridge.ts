import { echo } from './echo.js'
import { BenchAssert, BenchNow, BenchReport } from './clock.ahk'

let start = BenchNow()
const first = echo(42)
const firstMs = BenchNow() - start
BenchAssert(first === 42)

let total = 0
start = BenchNow()
for (let index = 0; index < 1000; index++) total += echo(index)
const scalarMs = BenchNow() - start
BenchAssert(total === 499500)

const payload = { tag: 'workspaces', values: Array.from({ length: 256 }, (_, index) => index) }
total = 0
start = BenchNow()
for (let index = 0; index < 100; index++) {
  const result = echo(payload)
  if (result.tag === payload.tag && result.values.length === 256) total += result.values[255]!
}
const recordMs = BenchNow() - start
BenchAssert(total === 25500)
BenchReport('first-ms', firstMs)
BenchReport('scalar-ms-per-call', scalarMs / 1000)
BenchReport('record-256-ms-per-call', recordMs / 100)
