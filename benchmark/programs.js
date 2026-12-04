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

  const data = dataset(2048, 17)
  const expected = data.filter(({ enabled }) => enabled).toSorted((first, second) =>
    first.label < second.label ? -1 : first.label > second.label ? 1 : 0)
  for (const variant of variants) {
    writeFileSync(variant.config, JSON.stringify(data))
    const resident = start(ahk, ['/ErrorStdOut=UTF-8', variant.observed])
    try {
      await resident.ready()
      assert.equal(readFileSync(variant.config, 'utf8'), JSON.stringify(expected, null, 2) + '\n')
      const usage = readResources(native, fixtures, resident, idleSeconds * 1000)
      record(report, 'workspace-config-' + variant.name, 'peak-working-set', 'bytes', usage.get('peak-working-set-bytes'))
      record(report, 'workspace-config-' + variant.name, 'idle-private', 'bytes', usage.get('private-bytes'))
      record(report, 'workspace-config-' + variant.name, 'idle-cpu', 'ms', usage.get('cpu-ms'))
    } finally {
      await resident.stop()
    }
  }
}
