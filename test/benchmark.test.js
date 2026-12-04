import assert from 'node:assert/strict'
import { test } from 'node:test'
import { record } from '../benchmark/report.js'

test('BM4 preserves raw sample order and uses nearest-rank percentiles', () => {
  const report = { measurements: [] }
  const samples = Array.from({ length: 20 }, (_, index) => 20 - index)
  record(report, 'workspace', 'hotkey-to-focus', 'ms', samples)
  record(report, 'workspace', 'ahk', 'bytes', [65729])
  assert.deepEqual(report.measurements, [
    { workload: 'workspace', metric: 'hotkey-to-focus', unit: 'ms', samples, p50: 10, p95: 19 },
    { workload: 'workspace', metric: 'ahk', unit: 'bytes', samples: [65729], p50: 65729, p95: 65729 },
  ])
  for (const invalid of [[], [NaN], [Infinity], [-1]]) {
    assert.throws(() => record(report, 'workspace', 'hotkey-to-focus', 'ms', invalid), /Invalid samples/)
  }
})
