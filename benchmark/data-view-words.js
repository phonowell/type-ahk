import assert from 'node:assert/strict'
import { cpSync, mkdirSync, mkdtempSync, readFileSync, rmSync, statSync, writeFileSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join, resolve } from 'node:path'
import { run, record } from './report.js'

const scratch = mkdtempSync(join(tmpdir(), 'type-ahk-word-benchmark-'))
const entry = join(scratch, 'data-view-words.ts')
const seeds = [17, 31, 59, 113]
const variants = [
  { name: 'baseline', compiler: resolve('node_modules/.type-ahk-word-baseline/dist/cli.js') },
  { name: 'current', compiler: resolve('dist/cli.js') },
]
const report = { samples: 12, warmups: 2, seeds, records: 8192, measurements: [] }
try {
  for (const file of ['data-view-words.ts', 'clock.ahk', 'clock.d.ahk.ts', 'clock.mjs']) {
    cpSync(join('benchmark/fixtures', file), join(scratch, file))
  }
  // Use the same compiled runtime for both variants apart from the word reversal.
  const baseline = resolve('node_modules/.type-ahk-word-baseline')
  mkdirSync(baseline, { recursive: true })
  for (const file of ['dist', 'types', 'package.json']) {
    cpSync(file, join(baseline, file), { recursive: true })
  }
  const runtime = join(baseline, 'dist/backend/data-view-runtime.js')
  const implementation = readFileSync(runtime, 'utf8').replaceAll('\r\n', '\n')
  assert.match(implementation, /ts_runtime_reverseViewWord/)
  const previous = implementation
    .replace(/ts_runtime_reverseViewWord\(source, index, target, destination, width\) \{[\s\S]*?\n\}\n\n/, '')
    .replace('        ts_runtime_reverseViewWord(source, index, bytes, 0, width)',
      '        Loop width\n            NumPut("UChar", NumGet(source, index + width - A_Index, "UChar"), bytes, A_Index - 1)')
    .replace('            ts_runtime_reverseViewWord(bytes, 0, target, index, width)',
      '            Loop width\n                NumPut("UChar", NumGet(bytes, width - A_Index, "UChar"), target, index + A_Index - 1)')
  assert.doesNotMatch(previous, /ts_runtime_reverseViewWord/)
  writeFileSync(runtime, previous)
  for (const variant of variants) {
    variant.output = join(scratch, variant.name + '.ahk')
    variant.exe = join(scratch, variant.name + '.exe')
    run(process.execPath, [variant.compiler, entry, '-o', variant.output])
    run(process.execPath, [variant.compiler, entry, '-o', variant.exe, '--exe'])
    record(report, variant.name, 'script-bytes', 'bytes', [statSync(variant.output).size])
    record(report, variant.name, 'exe-bytes', 'bytes', [statSync(variant.exe).size])
    variant.timings = new Map()
  }
  const ts = (await import('typescript')).default
  const source = readFileSync(entry, 'utf8').replace("'./clock.ahk'", "'./clock.mjs'")
  const node = join(scratch, 'node.mjs')
  writeFileSync(node, ts.transpileModule(source, { compilerOptions: { target: ts.ScriptTarget.ES2022, module: ts.ModuleKind.ESNext } }).outputText)
  function measurements(output) {
    return new Map(output.split(/\r?\n/).map(line => {
      const [key, val] = line.trim().split(/\s+/)
      return [key, Number(val)]
    }))
  }
  const nodeVariant = { name: 'node', timings: new Map() }
  const bySeed = new Map(seeds.map(seed => [seed, measurements(run(process.execPath, [node, String(seed)]))]))
  for (let round = 0; round < report.samples + report.warmups; round++) {
    const seed = seeds[round % seeds.length]
    const expected = bySeed.get(seed)
    const order = round % 2 ? [nodeVariant, ...variants.toReversed()] : [...variants, nodeVariant]
    for (const variant of order) {
      const command = variant.exe ?? process.execPath
      const args = variant.exe ? [String(seed)] : [node, String(seed)]
      for (const [metric, value] of measurements(run(command, args))) {
        assert.ok(Number.isFinite(value), metric)
        if (metric.endsWith('-checksum')) assert.equal(value, expected.get(metric), metric)
        else if (round >= report.warmups) {
          if (!variant.timings.has(metric)) variant.timings.set(metric, [])
          variant.timings.get(metric).push(value)
        }
      }
    }
  }
  for (const v of [...variants, nodeVariant]) {
    for (const [metric, samples] of v.timings) record(report, v.name, metric, 'ms', samples)
  }
  writeFileSync('dist/data-view-words.json', JSON.stringify(report, null, 2) + '\n')
} finally {
  rmSync(scratch, { recursive: true, force: true })
}
