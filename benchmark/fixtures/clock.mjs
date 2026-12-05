import assert from 'node:assert/strict'

export function BenchNow() {
  return performance.now()
}

export function BenchAssert(condition) {
  assert.ok(condition, 'Benchmark checksum mismatch')
}

export function BenchReport(metric, value) {
  console.log(metric, value.toFixed(9))
}

export function BenchResident() {
  process.stdout.write('ready\n')
  // Keep a handle open throughout the sampling window.
  process.stdin.resume()
}

export function BenchSeed() {
  return Number(process.argv[2])
}

export function BenchHold() {
  if (process.argv.length > 3) BenchResident()
}
