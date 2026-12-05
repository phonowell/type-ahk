import assert from 'node:assert/strict'
import { cpSync, mkdirSync, mkdtempSync, readFileSync, rmSync, statSync, writeFileSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join, resolve } from 'node:path'
import ts from 'typescript'
import { record, run } from './report.js'

const temp = mkdtempSync(join(tmpdir(), 'type-ahk-numeric-'))
const baseline = resolve('node_modules/.type-ahk-numeric-values-baseline')
const report = { samples: 24, warmups: 2, iterations: 50000, measurements: [] }
try {
  for (const file of ['numeric-values.ts', 'clock.ahk', 'clock.d.ahk.ts', 'clock.mjs']) {
    cpSync(join('benchmark/fixtures', file), join(temp, file))
  }
  const cachedBits = resolve('node_modules/.type-ahk-numeric-values-cached-bits')
  for (const compiler of [baseline, cachedBits]) {
    mkdirSync(compiler, { recursive: true })
    for (const file of ['dist', 'types', 'package.json']) cpSync(file, join(compiler, file), { recursive: true })
  }
  const runtimes = [
    [baseline, 'cf6659511b465940f2cdb5a1a554139b862bd01d'],
    [cachedBits, 'b129098fb7c1b27c7d7a98b769ce6d4fc4f8b91c'],
  ]
  for (const [compiler, revision] of runtimes) {
    const source = run('git', ['show', revision + ':src/backend/number-runtime.ts'])
    assert.match(source, /ts_runtime_numberConstant/)
    writeFileSync(join(compiler, 'dist/backend/number-runtime.js'), source + '\n')
  }
  const expressions = join(baseline, 'dist/frontend/lowering/expressions.js')
  const output = readFileSync(expressions, 'utf8').replaceAll('\r\n', '\n')
  const direct = /^ +if \(operator === '\/' && right.kind === 'number' && right.value !== 0\) \{[^}]*return \{ kind: 'binary', operator, left, right \};\n +\}\n/m
  assert.match(output, direct)
  writeFileSync(expressions, output.replace(direct, ''))
  const entry = join(temp, 'numeric-values.ts')
  const variants = [
    ['baseline', join(baseline, 'dist/cli.js')],
    ['cached-bits', join(cachedBits, 'dist/cli.js')],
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
  const node = join(temp, 'numeric-values.mjs')
  writeFileSync(node, ts.transpileModule(source, { compilerOptions: { target: ts.ScriptTarget.ES2022, module: ts.ModuleKind.ESNext } }).outputText)
  variants.push({ name: 'node', command: process.execPath, args: [node], timings: new Map() })
  for (let round = 0; round < report.samples + report.warmups; round++) {
    const seed = 17 + round % 7
    for (let offset = 0; offset < variants.length; offset++) {
      const variant = variants[(round + offset) % variants.length]
      const output = run(variant.command, [...variant.args, String(seed)])
      for (const line of output.split(/\r?\n/)) {
        const [metric, sample] = line.split(' ')
        assert.ok(['division', 'exceptional'].includes(metric) && Number.isFinite(Number(sample)), line)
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
  writeFileSync('dist/numeric-values.json', JSON.stringify(report, null, 2) + '\n')
} finally {
  rmSync(temp, { recursive: true, force: true })
}
