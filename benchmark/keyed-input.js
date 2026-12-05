import assert from 'node:assert/strict'
import { cpSync, mkdirSync, mkdtempSync, readFileSync, rmSync, statSync, writeFileSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join, resolve } from 'node:path'
import ts from 'typescript'
import { record, run } from './report.js'

const temp = mkdtempSync(join(tmpdir(), 'type-ahk-keyed-'))
const baseline = resolve('node_modules/.type-ahk-keyed-baseline')
const report = { samples: 12, warmups: 2, entries: 2048, repetitions: 16, measurements: [] }
try {
  for (const file of ['keyed-input.ts', 'clock.ahk', 'clock.d.ahk.ts', 'clock.mjs']) {
    cpSync(join('benchmark/fixtures', file), join(temp, file))
  }
  mkdirSync(baseline, { recursive: true })
  for (const file of ['dist', 'types', 'package.json']) cpSync(file, join(baseline, file), { recursive: true })
  const runtime = join(baseline, 'dist/backend/keyed-runtime.js')
  const priorRevision = 'cae5f5f4060f5f2004846cc730f7ebb93504fd48'
  const oldKeyedRuntime = run('git', ['show', priorRevision + ':src/backend/keyed-runtime.ts'])
  assert.match(oldKeyedRuntime, /ts_runtime_fillKeyedCollection/)
  writeFileSync(runtime, oldKeyedRuntime + '\n')
  const commonRuntime = join(baseline, 'dist/backend/runtime.js')
  const commonText = readFileSync(commonRuntime, 'utf8').replaceAll('\r\n', '\n')
  const cached = '    position := Integer(index) + 1\n    return items.Has(position) ? items[position] : ts_runtime_undefined()'
  assert.ok(commonText.includes(cached))
  writeFileSync(commonRuntime, commonText.replace(cached,
    '    return items.Has(Integer(index) + 1) ? items[Integer(index) + 1] : ts_runtime_undefined()'))
  const entry = join(temp, 'keyed-input.ts')
  const variants = [
    ['baseline', join(baseline, 'dist/cli.js')],
    ['current', resolve('dist/cli.js')],
  ].map(([name, compiler]) => {
    const output = join(temp, name + '.ahk')
    const exe = join(temp, name + '.exe')
    run(process.execPath, [compiler, entry, '-o', output])
    run(process.execPath, [compiler, entry, '-o', exe, '--exe'])
    record(report, name, 'script-bytes', 'bytes', [statSync(output).size])
    record(report, name, 'exe-bytes', 'bytes', [statSync(exe).size])
    return { name, command: exe, args: [], timings: new Map() }
  })
  const source = readFileSync(entry, 'utf8').replace("'./clock.ahk'", "'./clock.mjs'")
  const node = join(temp, 'keyed-input.mjs')
  writeFileSync(node, ts.transpileModule(source, { compilerOptions: { target: ts.ScriptTarget.ES2022, module: ts.ModuleKind.ESNext } }).outputText)
  variants.push({ name: 'node', command: process.execPath, args: [node], timings: new Map() })
  for (let round = 0; round < report.samples + report.warmups; round++) {
    const seed = 17 + round % 7
    for (let offset = 0; offset < variants.length; offset++) {
      const variant = variants[(round + offset) % variants.length]
      const output = run(variant.command, [...variant.args, String(seed)])
      for (const line of output.split(/\r?\n/)) {
        const [metric, sample] = line.split(' ')
        assert.ok(['map-constructor', 'set-constructor'].includes(metric) && Number.isFinite(Number(sample)), line)
        if (round < report.warmups) continue
        if (!variant.timings.has(metric)) variant.timings.set(metric, [])
        variant.timings.get(metric).push(Number(sample))
      }
    }
  }
  for (const variant of variants) {
    assert.equal(variant.timings.size, 2)
    for (const [metric, samples] of variant.timings) {
      assert.equal(samples.length, report.samples)
      record(report, variant.name, metric, 'ms', samples)
    }
  }
  writeFileSync('dist/keyed-input.json', JSON.stringify(report, null, 2) + '\n')
} finally {
  rmSync(temp, { recursive: true, force: true })
}
