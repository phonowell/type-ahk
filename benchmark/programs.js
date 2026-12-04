import assert from 'node:assert/strict'
import { cpSync, mkdirSync, readFileSync, statSync, writeFileSync } from 'node:fs'
import { join, resolve } from 'node:path'
import { record, run } from './report.js'

export async function benchmarkPrograms({ root, scratch, report, cliBuild, ahk, native, fixtures, start, readResources, packager }) {
  const base = process.env.TYPE_AHK_BASELINE_CLI
  const { samples, warmups, idleSeconds } = report.options
  const variants = [{ name: 'current' }, ...(base ? [{ name: 'baseline', compiler: resolve(base) }] : [])]
  const source = join(root, 'examples', 'workspace', 'config')
  for (const variant of variants) {
    const directory = join(scratch, 'workspace-config-' + variant.name)
    mkdirSync(directory)
    cpSync(source, directory, { recursive: true })
    const entry = join(directory, 'main.ts')
    const script = join(directory, 'workspace-config.ahk')
    cliBuild(entry, script, [], variant.compiler)
    const exe = packager ? join(directory, 'workspace-config.exe') : undefined
    if (exe) cliBuild(entry, exe, ['--exe'], variant.compiler)
    variant.program = exe ?? ahk
    variant.args = exe ? ['/ErrorStdOut=UTF-8'] : ['/ErrorStdOut=UTF-8', script]
    variant.profile = join(directory, 'profile.ahk')
    writeFileSync(variant.profile, profileSource(readFileSync(script, 'utf8')))
    variant.config = join(directory, 'workspaces.json')
    variant.observed = join(directory, 'resource-sample.ahk')
    writeFileSync(variant.observed, readFileSync(script, 'utf8') +
      '\nFileAppend("ready" Chr(10), "*", "UTF-8-RAW")\nPersistent()\n')
    record(report, 'workspace-config-' + variant.name, 'ahk', 'bytes', [statSync(script).size])
    if (exe) record(report, 'workspace-config-' + variant.name, 'exe', 'bytes', [statSync(exe).size])
  }

  function dataset(count, seed) {
    return Array.from({ length: count }, (_, index) => ({
      id: 'workspace-' + index,
      label: String((index * 83 + seed) % 173) + (index % 9 ? ' · 编辑' : ' · "Sketch" 🌍'),
      enabled: (index + seed) % 6 !== 0,
    }))
  }

  for (const count of [64, 2048]) {
    const timings = variants.map(() => [])
    for (let round = 0; round < samples + warmups; round++) {
      const entries = dataset(count, round + 17)
      const input = JSON.stringify(entries, null, round % 2 ? 2 : undefined)
      const expected = entries.filter(({ enabled }) => enabled).toSorted((first, second) =>
        first.label < second.label ? -1 : first.label > second.label ? 1 : 0)
      const config = JSON.stringify(expected, null, 2) + '\n'
      const stdout = expected.map(({ id }) => id).join(',')
      for (let offset = 0; offset < variants.length; offset++) {
        const index = (round + offset) % variants.length
        const variant = variants[index]
        writeFileSync(variant.config, input)
        const began = performance.now()
        const result = run(variant.program, variant.args)
        const elapsed = performance.now() - began
        assert.equal(result, stdout, 'Workspace configuration stdout for ' + variant.name)
        assert.equal(readFileSync(variant.config, 'utf8'), config, 'Workspace configuration file for ' + variant.name)
        if (round >= warmups) timings[index].push(elapsed)
      }
    }
    for (const [index, { name }] of variants.entries()) {
      record(report, 'workspace-config-' + name, 'process-to-exit-' + count, 'ms', timings[index])
    }
  }

  const stages = ['read-and-parse', 'validate', 'filter-and-sort', 'serialize-and-write', 'report']
  const profiles = variants.map(() => stages.map(() => []))
  for (let round = 0; round < samples + warmups; round++) {
    const data = dataset(2048, round + 17)
    const expected = data.filter(({ enabled }) => enabled).toSorted((first, second) =>
      first.label < second.label ? -1 : first.label > second.label ? 1 : 0)
    for (let offset = 0; offset < variants.length; offset++) {
      const index = (round + offset) % variants.length
      const { config, profile } = variants[index]
      writeFileSync(config, JSON.stringify(data, null, round % 2 ? 2 : undefined))
      const [ids, ...deltas] = native(profile).split(/\r?\n/)
      assert.equal(ids, expected.map(({ id }) => id).join(','))
      assert.equal(readFileSync(config, 'utf8'), JSON.stringify(expected, null, 2) + '\n')
      assert.equal(deltas.length, stages.length)
      if (round >= warmups) deltas.forEach((delta, stage) => profiles[index][stage].push(Number(delta)))
    }
  }
  for (const [index, { name }] of variants.entries()) {
    for (const [stage, metric] of stages.entries()) {
      record(report, 'workspace-config-profile-' + name, metric, 'ms', profiles[index][stage])
    }
  }

  const data = dataset(2048, 17)
  const expected = data.filter(({ enabled }) => enabled).toSorted((first, second) =>
    first.label < second.label ? -1 : first.label > second.label ? 1 : 0)
  const resourceSamples = variants.map(() => new Map())
  for (let round = 0; round < 5; round++) {
    for (let offset = 0; offset < variants.length; offset++) {
      const index = (round + offset) % variants.length
      const variant = variants[index]
      writeFileSync(variant.config, JSON.stringify(data))
      const resident = start(ahk, ['/ErrorStdOut=UTF-8', variant.observed])
      try {
        await resident.ready()
        assert.equal(readFileSync(variant.config, 'utf8'), JSON.stringify(expected, null, 2) + '\n')
        const usage = readResources(native, fixtures, resident, idleSeconds * 1000)
        for (const [metric, values] of usage) {
          if (!resourceSamples[index].has(metric)) resourceSamples[index].set(metric, [])
          resourceSamples[index].get(metric).push(...values)
        }
      } finally {
        await resident.stop()
      }
    }
  }
  for (const [index, { name }] of variants.entries()) {
    const samples = resourceSamples[index]
    record(report, 'workspace-config-' + name, 'peak-working-set', 'bytes', samples.get('peak-working-set-bytes'))
    record(report, 'workspace-config-' + name, 'idle-private', 'bytes', samples.get('private-bytes'))
    record(report, 'workspace-config-' + name, 'idle-cpu', 'ms', samples.get('cpu-ms'))
  }
}

function profileSource(source) {
  const boundaries = [
    'global ts_entries :=',
    'if ((!(' + 'ts_entries is Array',
    'global ts_active :=',
    'global ts_temporary :=',
    'FileAppend((ts_runtime_arrayJoin(ts_runtime_arrayMap(ts_active',
  ]
  const blocks = source.split('\n')
  for (const [index, prefix] of boundaries.entries()) {
    const at = blocks.findIndex((line) => line.startsWith(prefix))
    assert.ok(at >= 0, 'Missing profile marker ' + prefix)
    blocks.splice(at, 0, 'benchProfile' + index + ' := BenchProfileNow()')
  }
  blocks.push('benchProfile5 := BenchProfileNow()')
  for (let index = 0; index < boundaries.length; index++) {
    // chr(10) lets the timer preserve the original application stdout as its first line.
    blocks.push('FileAppend((benchProfile' + (index + 1) + ' - benchProfile' + index + ') . Chr(10), "*", "UTF-8-RAW")')
  }
  blocks.push(
    'BenchProfileNow() {',
    '    static frequency := 0',
    '    if !frequency',
    '        DllCall("QueryPerformanceFrequency", "Int64*", &frequency)',
    '    DllCall("QueryPerformanceCounter", "Int64*", &ticks := 0)',
    '    return ticks * 1000.0 / frequency',
    '}',
  )
  return blocks.join('\n')
}
