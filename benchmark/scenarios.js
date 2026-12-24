import { pairedLatency, origin } from './optimization.js'
import assert from 'node:assert/strict'
import { copyFileSync, mkdirSync, readFileSync, readdirSync, rmSync, statSync, writeFileSync } from 'node:fs'
import { dirname, join, resolve } from 'node:path'
import { record, run } from './report.js'
import { measuredSeeds, scenarioInput, scenarios, validationSeed } from './scenario-inputs.js'

const errorOutput = '/ErrorStdOut=UTF-8'

function prepare(directory, data, endpoint) {
  const sample = join(directory, 'sample')
  rmSync(sample, { recursive: true, force: true })
  mkdirSync(sample)
  writeFileSync(join(sample, 'input.txt'), data.input)
  if (endpoint) writeFileSync(join(sample, 'endpoint.txt'), endpoint)
  for (const { name, bytes } of data.extraFiles ?? []) {
    const target = join(sample, name)
    mkdirSync(dirname(target), { recursive: true })
    writeFileSync(target, bytes)
  }
  if (data.files) {
    const inbox = join(sample, 'inbox')
    mkdirSync(inbox)
    for (const { name, data: bytes } of data.files) writeFileSync(join(inbox, name), bytes)
  }
  return sample
}

function verify(sample, data) {
  assert.equal(readFileSync(join(sample, 'result.txt'), 'utf8'), data.output)
  if (data.files) {
    assert.deepEqual(readdirSync(join(sample, 'inbox')), [])
    assert.deepEqual(readdirSync(join(sample, 'archive')).sort(), ['data', 'text'])
    for (const bucket of ['data', 'text']) {
      const folder = join(sample, 'archive', bucket)
      const files = data.files.filter((file) => file.bucket === bucket)
      assert.deepEqual(readdirSync(folder).sort(), files.map((file) => file.name).sort())
      for (const { name, data: bytes } of files) assert.deepEqual(readFileSync(join(folder, name)), bytes, name)
    }
  }
}

export async function benchmarkScenarios({ report, cliBuild, ahk, native, fixtures, start, readResources, packager }) {
  const support = join(fixtures, 'scenarios')
  const endpointFile = join(support, 'endpoint.txt')
  const server = start(process.execPath, [join(support, 'http-host.mjs'), endpointFile])
  try {
    await server.ready()
    const endpoint = readFileSync(endpointFile, 'utf8')
    assert.match(endpoint, /^http:\/\/127\.0\.0\.1:\d+$/)
    await measureScenarios({ report, cliBuild, ahk, native, fixtures, start, readResources, packager, support, endpoint })
  } finally {
    await server.stop()
  }
}

async function measureScenarios({ report, cliBuild, ahk, native, fixtures, start, readResources, packager, support, endpoint }) {
  const { samples, warmups, idleSeconds } = report.options
  const baseline = process.env.TYPE_AHK_ORIGIN_CLI || process.env.TYPE_AHK_BASELINE_CLI
  if (baseline) report.environment.baselineRevision = process.env.TYPE_AHK_ORIGIN_CLI
    ? process.env.TYPE_AHK_ORIGIN_REVISION : process.env.TYPE_AHK_BASELINE_REVISION
  report.scenarios = {
    measuredSeeds, validationSeed,
    workloads: scenarios.map(({ name, sizes, upstream }) => ({ name, sizes, ...(upstream && { upstream }) })),
  }

  for (const scenario of scenarios) {
    const { name, sizes, clipboard, timer, desktop, http, upstream } = scenario
    console.log('Compare scenario ' + name)
    const variants = []

    function add(variant, command, args, payload, deployment) {
      const workload = name + '-' + variant
      const directory = join(support, workload)
      mkdirSync(directory)
      record(report, workload, 'payload', 'bytes', [payload])
      record(report, workload, 'deployment', 'bytes', [deployment])
      variants.push({ workload, directory, command, args })
    }

    const interpreterBytes = statSync(ahk).size
    const handwritten = join(support, name + '.ahk')
    const localHelpers = ['host.ahk', ...(scenario.native ? ['native.ahk'] : [])]
    const helpers = [...localHelpers.map((file) => join(support, file)), ...(timer ? [join(fixtures, 'clock.ahk')] : [])]
    const scriptBytes = statSync(handwritten).size + helpers.reduce((sum, path) => sum + statSync(path).size, 0)
    const manualDir = join(support, name + '-ahk')
    const manual = join(manualDir, name + '.ahk')
    add('ahk', ahk, [errorOutput, manual], scriptBytes, scriptBytes + interpreterBytes)
    copyFileSync(handwritten, manual)
    for (const file of localHelpers) copyFileSync(join(support, file), join(manualDir, file))
    if (timer) copyFileSync(join(fixtures, 'clock.ahk'), join(support, 'clock.ahk'))

    if (clipboard || desktop) {
      const operation = clipboard ? 'clipboard' : 'desktop window and control'
      report.skipped.push({ workload: name + '-node', reason: 'Node.js has no built-in Windows ' + operation + ' API' })
    } else {
      const file = upstream ? 'node-extended.mjs' : 'node.mjs'
      const node = join(support, file)
      const target = join(support, name + '-node', file)
      const bytes = statSync(node).size
      add('node', process.execPath, [target, name], bytes, bytes + statSync(process.execPath).size)
      copyFileSync(node, target)
    }

    for (const { variant, compiler } of [{ variant: 'type-ahk' }, ...(baseline ?
      [{ variant: 'type-ahk-baseline', compiler: resolve(baseline) }] : [])]) {
      const entry = join(support, name + '.ts')
      const directory = join(support, name + '-' + variant)
      mkdirSync(directory)
      // Keep the emitted local includes next to the script for interpreter execution.
      for (const file of localHelpers) copyFileSync(join(support, file), join(directory, file))
      const script = join(directory, name + '.ahk')
      const built = cliBuild(entry, script, [], compiler)
      const scriptSize = built.bytes + helpers.reduce((sum, path) => sum + statSync(path).size, 0)
      const workload = name + '-' + variant
      record(report, workload, 'cli-wall', 'ms', [built.wallMs])
      record(report, workload, 'cli-cpu', 'ms', [built.cpuMs])
      if (built.peakRssKiB > 0) record(report, workload, 'cli-peak-rss', 'KiB', [built.peakRssKiB])
      record(report, workload, 'script-payload', 'bytes', [scriptSize])
      let command = ahk
      let args = [errorOutput, script]
      let payload = scriptSize
      let deployed = payload + interpreterBytes
      if (packager) {
        command = join(directory, name + '.exe')
        args = []
        payload = cliBuild(entry, command, ['--exe'], compiler).bytes
        deployed = payload
        record(report, workload, 'exe', 'bytes', [payload])
      }
      record(report, workload, 'payload', 'bytes', [payload])
      record(report, workload, 'deployment', 'bytes', [deployed])
      variants.push({ workload, directory, command, args })
    }

    for (const size of sizes) {
      const results = variants.map(() => ({ elapsed: [], dispatch: [] }))
      for (let round = 0; round <= samples + warmups; round++) {
        const validation = round === samples + warmups
        const seed = validation ? validationSeed : measuredSeeds[round % measuredSeeds.length]
        const data = scenarioInput(name, size, seed)
        for (let offset = 0; offset < variants.length; offset++) {
          const index = (round + offset) % variants.length
          const variant = variants[index]
          const sample = prepare(variant.directory, data, http ? endpoint : undefined)
          const started = performance.now()
          const stdout = run(variant.command, [...variant.args, String(size)])
          const elapsed = performance.now() - started
          verify(sample, data)
          const match = timer && /^dispatch (\d+(?:\.\d+)?)$/.exec(stdout)
          assert.ok(timer ? match : stdout === '', 'Unexpected stdout for ' + variant.workload + ': ' + stdout)
          if (round >= warmups && !validation) {
            results[index].elapsed.push(elapsed)
            if (match) results[index].dispatch.push(Number(match[1]))
          }
        }
      }
      for (const [index, { workload }] of variants.entries()) {
        record(report, workload, 'process-to-exit-' + size, 'ms', results[index].elapsed)
        if (timer) record(report, workload, 'dispatch-' + size, 'ms', results[index].dispatch)
      }
    }

    const size = sizes.at(-1)
    const data = scenarioInput(name, size, validationSeed)
    for (const { workload, directory, command, args } of variants) {
      const sample = prepare(directory, data, http ? endpoint : undefined)
      const resident = start(command, [...args, String(size), 'hold'])
      try {
        const started = await resident.ready()
        verify(sample, data)
        const resources = readResources(native, fixtures, resident, idleSeconds * 1000)
        record(report, workload, 'process-to-hold-' + size, 'ms', [started])
        record(report, workload, 'peak-working-set', 'bytes', resources.get('peak-working-set-bytes'))
        record(report, workload, 'idle-private', 'bytes', resources.get('private-bytes'))
        record(report, workload, 'idle-cpu', 'ms', resources.get('cpu-ms'))
      } finally {
        await resident.stop()
      }
    }
  }
  report.scenarios.latency = scenarioLatency(report)
}

// Derive the denominator from the workload registry even for a partial
// report. A missing workload cannot silently shrink the comparison.
export function scenarioLatency(report) {
  const rows = [], missing = []
  if (report.environment.baselineRevision !== origin) missing.push('origin')
  for (const { name, sizes, timer } of scenarios) {
    for (const size of sizes) {
      for (const metric of timer ? ['process-to-exit', 'dispatch'] : ['process-to-exit']) {
        const row = pairedLatency(report, name + '-type-ahk', metric + '-' + size)
        if (row) rows.push(row)
        else missing.push(name + '/' + metric + '-' + size)
      }
    }
  }
  return { rows, missing }
}
