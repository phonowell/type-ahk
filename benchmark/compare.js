import assert from 'node:assert/strict'
import { readFileSync, statSync, writeFileSync } from 'node:fs'
import { join, resolve } from 'node:path'
import { setTimeout as delay } from 'node:timers/promises'
import ts from 'typescript'
import { record, run } from './report.js'

function emitNode(fixtures, name) {
  const entry = join(fixtures, name + '.ts')
  const source = readFileSync(entry, 'utf8').replace("from './clock.ahk'", "from './clock.mjs'")
  const { outputText } = ts.transpileModule(source, {
    compilerOptions: { target: ts.ScriptTarget.ES2022, module: ts.ModuleKind.ES2022 },
  })
  const output = join(fixtures, name + '-node.mjs')
  writeFileSync(output, outputText)
  return output
}

async function runNumericFunctions({ fixtures, report, cliBuild, ahk, parseMeasurements, native, start, readResources }) {
  const entry = join(fixtures, 'numeric-functions.ts')
  const script = join(fixtures, 'numeric-functions.ahk')
  const nodeScript = emitNode(fixtures, 'numeric-functions')
  cliBuild(entry, script, ['--native-numbers'])
  const common = ['/ErrorStdOut=UTF-8', script]
  const enabled = { ...process.env, TYPE_AHK_DISABLE_NATIVE_NUMBERS: '0' }
  const disabled = { ...enabled, TYPE_AHK_DISABLE_NATIVE_NUMBERS: '1' }
  const variants = [
    { name: 'native', command: ahk, args: common, env: enabled, samples: new Map() },
    { name: 'interpreted', command: ahk, args: common, env: disabled, samples: new Map() },
    { name: 'node', command: process.execPath, args: [nodeScript], env: enabled, samples: new Map() },
  ]
  const metrics = ['cold-energy-ms', 'energy-ms', 'recurrence-ms', 'grid-ms', 'byte-scan-ms']
  const { samples, warmups, idleSeconds } = report.options
  console.log('Compare numeric functions on runtime-provided inputs')
  for (let index = 0; index < samples + warmups; index++) {
    for (let offset = 0; offset < variants.length; offset++) {
      const variant = variants[(index + offset) % variants.length]
      const output = parseMeasurements(run(variant.command, [...variant.args, String(17 + index % 7)], { env: variant.env }))
      assert.equal(output.size, metrics.length)
      for (const metric of metrics) {
        const sample = output.get(metric)
        assert.equal(sample?.length, 1)
        if (index < warmups) continue
        if (!variant.samples.has(metric)) variant.samples.set(metric, [])
        variant.samples.get(metric).push(sample[0])
      }
    }
  }
  for (const { name, samples: values } of variants) {
    for (const [metric, measurements] of values) record(report, 'numeric-functions-' + name, metric, 'ms', measurements)
  }
  const deployment = statSync(script).size + statSync(join(fixtures, 'clock.ahk')).size
  record(report, 'numeric-functions-native', 'script-deployment', 'bytes', [deployment])
  const standard = join(fixtures, 'numeric-functions-standard.ahk')
  cliBuild(entry, standard)
  record(report, 'numeric-functions-standard', 'script-deployment', 'bytes',
    [statSync(standard).size + statSync(join(fixtures, 'clock.ahk')).size])
  for (const variant of variants.slice(0, 2)) {
    const resident = start(ahk, [...common, '19', 'hold'], variant.env)
    try {
      await resident.ready()
      const resource = readResources(native, fixtures, resident, idleSeconds * 1000)
      const workload = 'numeric-functions-' + variant.name
      record(report, workload, 'idle-private', 'bytes', resource.get('private-bytes'))
      record(report, workload, 'peak-working-set', 'bytes', resource.get('peak-working-set-bytes'))
      record(report, workload, 'idle-cpu', 'ms', resource.get('cpu-ms'))
    } finally {
      await resident.stop()
    }
  }
}

export async function compareRuntimes({ fixtures, report, cliBuild, ahk, native, start, parseMeasurements, readResources }) {
  await runNumericFunctions({ fixtures, report, cliBuild, ahk, parseMeasurements, native, start, readResources })
  const types = [
    {
      name: 'node', executable: process.execPath, clock: 'clock.mjs',
      build: (name) => emitNode(fixtures, name),
      args: (script) => [script],
    },
    {
      name: 'ahk-handwritten', executable: ahk, clock: 'clock.ahk',
      build: (name) => join(fixtures, name + '.ahk'),
      args: (script) => ['/ErrorStdOut=UTF-8', script],
    },
    {
      name: 'ahk-tuned', executable: ahk, clock: 'clock.ahk',
      build: (name) => join(fixtures, name === 'compute' ? 'compute-tuned.ahk' : name + '.ahk'),
      args: (script) => ['/ErrorStdOut=UTF-8', script],
    },
    {
      name: 'type-ahk', executable: ahk, clock: 'clock.ahk',
      build(name) {
        const output = join(fixtures, name + '-generated.ahk')
        cliBuild(join(fixtures, name + '.ts'), output)
        return output
      },
      args: (script) => ['/ErrorStdOut=UTF-8', script],
    },
  ]
  const baseline = process.env.TYPE_AHK_BASELINE_CLI
  if (baseline) {
    const generated = types.at(-1)
    types.push({
      ...generated,
      name: 'type-ahk-baseline',
      build(name) {
        const output = join(fixtures, name + '-baseline.ahk')
        cliBuild(join(fixtures, name + '.ts'), output, [], resolve(baseline))
        return output
      },
    })
  }
  const bytes = (path) => statSync(path).size
  const { samples, warmups, idleSeconds } = report.options
  const metrics = ['loop-ms', 'array-ms', 'map-ms']
  const workloadMetrics = {
    compute: metrics,
    'compute-mixed': metrics,
    'map-phases': ['insert-ms', 'update-ms', 'hit-ms', 'miss-ms', 'delete-ms'],
  }
  const workloads = Object.keys(workloadMetrics)
  const variants = types.map(({ build, args, ...variant }) => {
    const compute = Object.fromEntries(workloads.map((workload) => [workload, build(workload)]))
    const resident = build('resident')
    for (const [name, entry] of [...Object.entries(compute), ['resident', resident]]) {
      const scriptBytes = bytes(entry) + bytes(join(fixtures, variant.clock))
      const workload = name + '-' + variant.name
      record(report, workload, 'script-deployment', 'bytes', [scriptBytes])
      record(report, workload, 'script-with-interpreter', 'bytes', [scriptBytes + bytes(variant.executable)])
    }
    return {
      ...variant, compute: Object.fromEntries(Object.entries(compute).map(([workload, file]) => [workload, args(file)])),
      resident: args(resident), startup: [],
      samples: Object.fromEntries(workloads.map((workload) => [workload,
        Object.fromEntries(workloadMetrics[workload].map((metric) => [metric, []])),
      ])),
    }
  })

  // Exercise an odd prime length outside the timed distribution.
  for (const variant of variants) {
    const output = parseMeasurements(run(variant.executable, [...variant.compute['map-phases'], '137']))
    assert.equal(output.size, workloadMetrics['map-phases'].length)
    for (const metric of workloadMetrics['map-phases']) {
      assert.equal(output.get(metric)?.length, 1, 'Missing or repeated ' + metric + ' in validation/' + variant.name)
    }
  }

  console.log('Compare compute and startup with rotating runtime order')
  for (let index = 0; index < samples + warmups; index++) {
    for (let offset = 0; offset < variants.length; offset++) {
      const variant = variants[(index + offset) % variants.length]
      for (const [workload, metrics] of Object.entries(workloadMetrics)) {
        // Every variant receives the same seed in a round.
        const seed = String(17 + index % 7)
        const output = parseMeasurements(run(variant.executable, [...variant.compute[workload], seed]))
        assert.equal(output.size, metrics.length, 'Unexpected metric count for ' + workload + '/' + variant.name)
        for (const metric of metrics) {
          const values = output.get(metric)
          assert.equal(values?.length, 1, 'Missing or repeated ' + metric + ' in ' + workload + '/' + variant.name)
          if (index >= warmups) variant.samples[workload][metric].push(values[0])
        }
      }
      const resident = start(variant.executable, variant.resident)
      try {
        const startup = await resident.ready()
        if (index >= warmups) variant.startup.push(startup)
      } finally {
        await resident.stop()
      }
    }
  }
  for (const variant of variants) {
    for (const [workload, metricsByName] of Object.entries(variant.samples)) {
      for (const [metric, values] of Object.entries(metricsByName)) {
        record(report, workload + '-' + variant.name, metric, 'ms', values)
      }
    }
    const workload = 'resident-' + variant.name
    record(report, workload, 'process-to-ready', 'ms', variant.startup)
    console.log('Measure ' + variant.name + ' idle resources')
    const resident = start(variant.executable, variant.resident)
    try {
      await resident.ready()
      await delay(1000)
      const idle = readResources(native, fixtures, resident, idleSeconds * 1000)
      record(report, workload, 'idle-window', 'ms', idle.get('window-ms'))
      record(report, workload, 'idle-cpu', 'ms', idle.get('cpu-ms'))
      record(report, workload, 'idle-private', 'bytes', idle.get('private-bytes'))
      record(report, workload, 'peak-working-set', 'bytes', idle.get('peak-working-set-bytes'))
    } finally {
      await resident.stop()
    }
  }
}
