import assert from 'node:assert/strict'
import { copyFileSync, mkdirSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join, resolve } from 'node:path'
import { scenarioInput, measuredSeeds } from './scenario-inputs.js'
import { record, run } from './report.js'

const report = { options: { samples: 28, warmups: 3 }, measurements: [], skipped: [] }
const scratch = mkdtempSync(join(tmpdir(), 'type-ahk-timer-profile-'))
const source = readFileSync('benchmark/fixtures/scenarios/timer-burst.ts', 'utf8')
const size = 128
const variants = [
  ['before-array-index', process.env.TYPE_AHK_PRE_INDEX_CLI],
  ['previous', process.env.TYPE_AHK_BASELINE_CLI],
  ['current', resolve('dist/cli.js')],
]
const phased = source
  .replace('const started = BenchNow()', 'const started = BenchNow()\nlet registration = 0\nlet first = 0')
  .replace('hits[index] = ', 'if (first === 0) first = BenchNow() - started\n    hits[index] = ')
  .replace("BenchReport('dispatch', BenchNow() - started)", "const elapsed = BenchNow() - started\n      BenchReport('registration', registration)\n      BenchReport('first', first)\n      BenchReport('dispatch', elapsed)")
  .replace('  schedule(index, Number(delays[index]))',
    '  schedule(index, Number(delays[index]))\n  if (index === delays.length - 1) registration = BenchNow() - started')
assert.notEqual(phased, source)
try {
  for (const [name, cli] of variants) {
    const dir = join(scratch, name)
    const file = join(dir, 'program', 'timer-burst.ts')
    mkdirSync(join(dir, 'program', 'sample'), { recursive: true })
    copyFileSync('benchmark/fixtures/clock.ahk', join(dir, 'clock.ahk'))
    copyFileSync('benchmark/fixtures/scenarios/host.ahk', join(dir, 'program', 'host.ahk'))
    copyFileSync('benchmark/fixtures/clock.d.ahk.ts', join(dir, 'clock.d.ahk.ts'))
    copyFileSync('benchmark/fixtures/scenarios/host.d.ahk.ts', join(dir, 'program', 'host.d.ahk.ts'))
    writeFileSync(file, phased)
    run(process.execPath, [cli, file, '-o', join(dir, 'program', 'timer-burst.ahk')], { timeout: 60_000 })
  }
  const metrics = ['registration', 'first', 'dispatch']
  const samples = new Map(variants.map(([name]) => [name, new Map(metrics.map(m => [m, []]))]))
  for (let round = 0; round < report.options.samples + report.options.warmups; round++) {
    const seed = measuredSeeds[round % measuredSeeds.length]
    const expected = scenarioInput('timer-burst', size, seed)
    for (let offset = 0; offset < variants.length; offset++) {
      const [name] = variants[(round+offset) % variants.length]
      const dir = join(scratch, name, 'program')
      const sample = join(dir, 'sample')
      rmSync(join(sample, 'result.txt'), { force: true })
      writeFileSync(join(sample, 'input.txt'), expected.input)
      const stdout = run(process.env.AHK_EXE, ['/ErrorStdOut=UTF-8', join(dir, 'timer-burst.ahk')])
      assert.equal(readFileSync(join(sample, 'result.txt'), 'utf8'), expected.output)
      const values = new Map(stdout.split(/\r?\n/).map(line => line.split(' ')))
      assert.deepEqual([...values.keys()], metrics)
      if (round < report.options.warmups || Number(values.get('registration')) === 0) continue
      for (const metric of metrics) {
        const value = Number(values.get(metric))
        assert.ok(Number.isFinite(value) && value > 0)
        samples.get(name).get(metric).push(value)
      }
    }
  }
  for (const [variant, measures] of samples) {
    for (const [metric, values] of measures) {
      assert.ok(values.length >= 20)
      record(report, variant, metric, 'ms', values)
    }
  }
  writeFileSync('dist/benchmark.json', JSON.stringify(report, null, 2) + '\n')
} finally {
  rmSync(scratch, { recursive: true, force: true })
}
