import assert from 'node:assert/strict'
import { test } from 'node:test'
import { origin, repeatScore, score } from '../benchmark/optimization.js'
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

test('BM12 and BM13 check Map phases on measured and held-out inputs and reject lost writes and visits', () => {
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
    assert.deepEqual(execute(seed), ['insert-ms', 'update-ms', 'hit-ms', 'miss-ms', 'delete-ms', 'churn-ms', 'scan-ms'])
  }
  class LostUpdate extends Map {
    set(key, value) { return this.has(key) ? this : super.set(key, value) }
  }
  assert.throws(() => execute(137, LostUpdate), assert.AssertionError)
  class LostVisit extends Map {
    forEach(callback) { super.forEach((v, k) => { if (k !== this.keys().next().value) callback(v, k) }) }
  }
  assert.throws(() => execute(137, LostVisit), assert.AssertionError)
})


test('AO10–11 require complete paired rounds, both sums and deployment sizes', () => {
  const report = { measurements: [], environment: { originRevision: origin }, options: { samples: 20, warmups: 2 } }
  for (const workload of ['compute-type-ahk', 'compute-mixed-type-ahk']) {
    record(report, workload, 'script-deployment', 'bytes', [100000])
    for (const metric of ['loop-ms', 'array-ms', 'map-ms']) {
      const current = Array.from({ length: 20 }, (_, i) => i + 1)
      record(report, workload, metric, 'ms', current)
      record(report, workload + '-origin', metric, 'ms', current.map(x => x * 20))
    }
  }
  assert.equal(score(report).singleRunMeetsAO11, true)
  Object.assign(report, { revision: 'candidate', dirty: false, collectedAt: 'first', rotation: ['type-ahk', 'type-ahk-origin'] })
  Object.assign(report.environment, { platform: 'win32', arch: 'x64', autoHotkeyBinary: 'binary' })
  const repeat = structuredClone(report)
  assert.equal(repeatScore(report, repeat).meetsAO11, false)
  repeat.collectedAt = 'second'
  repeat.measurements.reverse()
  assert.deepEqual(repeatScore(report, repeat).missing, ['duplicate samples'])
  repeat.measurements.reverse()
  for (const m of repeat.measurements) if (m.unit === 'ms') m.samples = m.samples.map(v => v * 2)
  assert.equal(repeatScore(report, repeat).meetsAO11, true)
  repeat.rotation.pop()
  assert.equal(repeatScore(report, repeat).meetsAO11, false)
  repeat.rotation = report.rotation
  repeat.revision = 'different'
  assert.equal(repeatScore(report, repeat).meetsAO11, false)
  repeat.revision = report.revision
  repeat.measurements[2].samples.fill(1)
  assert.equal(repeatScore(report, repeat).meetsAO11, false)
  assert.deepEqual(score(report).six.median95, [20, 20])
  report.measurements[0].samples[0] = 99999.5
  assert.equal(score(report).singleRunMeetsAO11, false)
  report.measurements[0].samples[0] = 100000
  const overflow = structuredClone(report)
  overflow.measurements[1].samples.fill(Number.MIN_VALUE)
  assert.equal(score(overflow).six, null)
  report.measurements[0].samples[0]++
  assert.equal(score(report).singleRunMeetsAO11, false)
  report.measurements[0].samples[0]--
  report.measurements[1].samples.reverse()
  assert.equal(score(report).groups.compute.total.samples[0], 60 / 22)
  assert.equal(score(report).singleRunMeetsAO11, false)
  report.measurements[1].samples[0] = 0
  assert.equal(score(report).six, null)
  report.measurements.pop()
  assert.equal(score(report).missing.length, 2)
})

test('AO12 keeps all scenario sizes, timer boundaries and unavailable pairs visible', async () => {
  const { scenarioLatency } = await import('../benchmark/scenarios.js')
  const report = { environment: { baselineRevision: origin }, options: { samples: 20 }, measurements: [] }
  const workload = 'file-archive-type-ahk'
  assert.equal(scenarioLatency(report).missing.length, 39)
  record(report, workload, 'process-to-exit-12', 'ms', Array(20).fill(106))
  record(report, workload + '-baseline', 'process-to-exit-12', 'ms', Array(20).fill(100))
  const result = scenarioLatency(report)
  assert.equal(result.rows.length, 1)
  assert.equal(result.rows[0].intervalAboveBudget, true)
  assert.equal(result.missing.length, 38)
  assert.ok(result.missing.includes('gui-events/dispatch-64'))
  report.measurements[1].samples[5] = 0
  assert.equal(scenarioLatency(report).rows.length, 0)
})

test('AO12 changing inputs reject stale reductions, lost writes and excess visits', () => {
  const source = readFileSync(new URL('../benchmark/fixtures/array-changing.ts', import.meta.url), 'utf8')
  const execute = (code, seed) => {
    const { outputText } = ts.transpileModule(code, {
      compilerOptions: { target: ts.ScriptTarget.ES2022, module: ts.ModuleKind.CommonJS },
    })
    const metrics = []
    const clock = { BenchAssert: assert.ok, BenchSeed: () => seed, BenchNow: () => performance.now(),
      BenchReport: (name, elapsed) => { assert.ok(elapsed >= 0); metrics.push(name) } }
    runInNewContext(outputText, { exports: {}, require: () => clock })
    return metrics
  }
  for (const seed of [17, 18, 19, 20, 21, 22, 23, 137]) assert.deepEqual(execute(source, seed), ['array-ms'])
  for (const code of [source.replace('seed + pass', 'seed + 1'), source.replace('a[2] = v + 5', ''),
    source.replace('delete a[3]', ''), source.replace('pass * value', 'pass * (value + 39)')])
    assert.throws(() => execute(code, 19), assert.AssertionError)
})
