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

import { readFileSync } from 'node:fs'
import ts from 'typescript'
import { runInNewContext } from 'node:vm'

test('BM12 checks Map phases on measured and held-out inputs and rejects lost writes', () => {
  const source = readFileSync(new URL('../benchmark/fixtures/map-phases.ts', import.meta.url), 'utf8')
  const { outputText } = ts.transpileModule(source, {
    compilerOptions: { target: ts.ScriptTarget.ES2022, module: ts.ModuleKind.CommonJS },
  })
  function execute(seed, implementation = Map) {
    const metrics = []
    const clock = {
      BenchAssert: assert.ok, BenchSeed: () => seed, BenchNow: () => performance.now(),
      BenchReport: (name, elapsed) => { assert.ok(elapsed >= 0); metrics.push(name) },
    }
    runInNewContext(outputText, { exports: {}, require: () => clock, Map: implementation })
    return metrics
  }
  for (const seed of [17, 19, 23, 137, 211]) {
    assert.deepEqual(execute(seed), ['insert-ms', 'update-ms', 'hit-ms', 'miss-ms', 'delete-ms'])
  }
  class LostUpdate extends Map {
    set(key, value) { return this.has(key) ? this : super.set(key, value) }
  }
  assert.throws(() => execute(137, LostUpdate), assert.AssertionError)
})
