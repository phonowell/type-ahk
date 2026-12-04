import assert from 'node:assert/strict'
import { copyFileSync, mkdirSync, readFileSync, readdirSync, rmSync, statSync, writeFileSync } from 'node:fs'
import { join, resolve } from 'node:path'
import { record, run } from './report.js'
import { measuredSeeds, scenarioInput, scenarios, validationSeed } from './scenario-inputs.js'

const errorOutput = '/ErrorStdOut=UTF-8'

function prepare(directory, data) {
  const sample = join(directory, 'sample')
  rmSync(sample, { recursive: true, force: true })
  mkdirSync(sample)
  writeFileSync(join(sample, 'input.txt'), data.input)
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
  const { samples, warmups, idleSeconds } = report.options
  const baseline = process.env.TYPE_AHK_BASELINE_CLI
  const support = join(fixtures, 'scenarios')
  report.scenarios = { measuredSeeds, validationSeed, workloads: scenarios.map(({ name, sizes }) => ({ name, sizes })) }

  for (const scenario of scenarios) {
    const { name, sizes, clipboard, timer } = scenario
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
    const helpers = [join(support, 'host.ahk'), ...(timer ? [join(fixtures, 'clock.ahk')] : [])]
    const scriptBytes = statSync(handwritten).size + helpers.reduce((sum, path) => sum + statSync(path).size, 0)
    const manualDir = join(support, name + '-ahk')
    const manual = join(manualDir, name + '.ahk')
    add('ahk', ahk, [errorOutput, manual], scriptBytes, scriptBytes + interpreterBytes)
    copyFileSync(handwritten, manual)
    copyFileSync(helpers[0], join(manualDir, 'host.ahk'))
    if (timer) copyFileSync(helpers[1], join(support, 'clock.ahk'))

    if (clipboard) {
      report.skipped.push({ workload: name + '-node', reason: 'Node.js has no built-in Windows clipboard API' })
    } else {
      const node = join(support, 'node.mjs')
      const target = join(support, name + '-node', 'node.mjs')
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
      copyFileSync(helpers[0], join(directory, 'host.ahk'))
      const script = join(directory, name + '.ahk')
      const built = cliBuild(entry, script, [], compiler)
      const scriptSize = built.bytes + helpers.reduce((sum, path) => sum + statSync(path).size, 0)
      const workload = name + '-' + variant
      record(report, workload, 'script-payload', 'bytes', [scriptSize])
      let command = ahk
      let args = [errorOutput, script]
      let payload = scriptSize
      let deployed = payload + interpreterBytes
      if (packager) {
        command = join(directory, name + '.exe')
        args = [errorOutput]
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
          const sample = prepare(variant.directory, data)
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
      const sample = prepare(directory, data)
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
}
