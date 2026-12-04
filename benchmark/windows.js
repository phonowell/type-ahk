import assert from 'node:assert/strict'
import { spawn } from 'node:child_process'
import { appendFileSync, copyFileSync, cpSync, mkdirSync, statSync } from 'node:fs'
import { dirname, join, resolve } from 'node:path'
import { setTimeout as delay } from 'node:timers/promises'
import { record, run } from './report.js'
import { compareRuntimes } from './compare.js'
import { benchmarkPrograms } from './programs.js'
import { benchmarkScenarios } from './scenarios.js'

const errorOutput = '/ErrorStdOut=UTF-8'

function start(command, args, env) {
  const started = performance.now()
  const child = spawn(command, args, { windowsHide: true, env })
  let stderr = ''
  let stdout = ''
  let ready
  const closed = new Promise((resolve) => {
    child.once('close', (code) => resolve(code))
    child.once('error', (error) => { stderr += error.message })
  })
  child.stderr.setEncoding('utf8').on('data', (chunk) => { stderr += chunk })
  child.stdout.setEncoding('utf8').on('data', (chunk) => {
    stdout += chunk
    if (!ready && /(?:^|\n)ready\r?\n/.test(stdout)) ready = performance.now() - started
  })
  return {
    pid: child.pid,
    async ready() {
      while (ready === undefined && child.exitCode === null && performance.now() - started < 10_000) {
        await delay(5)
      }
      assert.ok(ready !== undefined, 'Missing ready marker from ' + command + ' ' + args.join(' ') + ': ' + stderr)
      return ready
    },
    async stop() {
      if (child.pid && child.exitCode === null) child.kill()
      await closed
    },
  }
}

function parseMeasurements(output) {
  const metrics = new Map()
  for (const line of output.split(/\r?\n/)) {
    const match = /^([a-z0-9-]+) (\d+(?:\.\d+)?)$/.exec(line)
    assert.ok(match, 'Unexpected AHK benchmark output ' + line)
    const [, metric, value] = match
    if (!metrics.has(metric)) metrics.set(metric, [])
    metrics.get(metric).push(Number(value))
  }
  return metrics
}

function readResources(native, fixtures, resident, windowMs) {
  return parseMeasurements(native(join(fixtures, 'resources.ahk'), [String(resident.pid), String(windowMs)], {
    timeout: windowMs + 10_000,
  }))
}

export async function benchmarkWindows({ root, scratch, cases, report, cliBuild, binary }) {
  const ahk = resolve(process.env.AHK_EXE)
  const packager = process.env.AHK2EXE && resolve(process.env.AHK2EXE)
  const dll = process.env.TYPE_AHK_JS_DLL && resolve(process.env.TYPE_AHK_JS_DLL)
  const fixtures = join(scratch, 'fixtures')
  const { samples, warmups, idleSeconds } = report.options
  const count = samples + warmups
  const native = (file, args = [], options = {}) => run(ahk, [errorOutput, file, ...args], options)
  const fixture = (name) => join(fixtures, name + '.ahk')
  const bytes = (file) => statSync(file).size
  report.environment.autoHotkey = native(fixture('version'))
  report.environment.autoHotkeyBinary = binary(ahk)
  if (packager) report.environment.ahk2ExeBinary = binary(packager)
  if (dll) report.environment.quickJSBridgeBinary = binary(dll)
  record(report, 'autohotkey', 'interpreter', 'bytes', [bytes(ahk)])
  if (report.options.scenarios) {
    report.environment.nodeBinary = binary(process.execPath)
    if (!packager) report.skipped.push({ workload: 'scenarios-exe', reason: 'AHK2EXE is required for EXE packaging' })
    await benchmarkScenarios({ report, cliBuild, ahk, native, fixtures, start, readResources, packager })
    return
  }
  if (report.options.compare) {
    report.environment.nodeBinary = binary(process.execPath)
    record(report, 'node', 'interpreter', 'bytes', [bytes(process.execPath)])
    await benchmarkPrograms({ root, scratch, report, cliBuild, ahk, native, fixtures, start, readResources, packager })
    await compareRuntimes({ fixtures, report, cliBuild, ahk, native, start, parseMeasurements, readResources })
    return
  }

  for (const [name, entry] of Object.entries(cases)) {
    if (name === 'bridge' && !dll) {
      report.skipped.push({ workload: name, reason: 'TYPE_AHK_JS_DLL is required for deployment and runtime' })
      continue
    }
    const script = join(dirname(entry), 'benchmark.ahk')
    const deployed = bytes(script) + (name === 'bridge' ? bytes(fixture('clock')) + bytes(dll) : 0)
    record(report, name, 'script-deployment', 'bytes', [deployed])
    record(report, name, 'script-deployment-with-interpreter', 'bytes', [deployed + bytes(ahk)])
    if (packager) {
      const packed = cliBuild(entry, join(dirname(entry), 'benchmark.exe'), ['--exe'])
      record(report, name, 'exe', 'bytes', [packed.bytes])
    }
  }
  if (dll) {
    record(report, 'bridge', 'dll', 'bytes', [bytes(dll)])
    copyFileSync(dll, join(fixtures, 'type-ahk-js.dll'))
  }
  if (!packager) report.skipped.push({ workload: 'windows-exe', reason: 'AHK2EXE is required for EXE packaging' })

  function measureProgram(name, file, metrics) {
    console.log('Run ' + name)
    const results = Object.fromEntries(metrics.map((metric) => [metric, []]))
    for (let index = 0; index < count; index++) {
      const output = parseMeasurements(native(file))
      assert.equal(output.size, metrics.length, 'Unexpected metric count for ' + name)
      for (const metric of metrics) {
        const values = output.get(metric)
        assert.equal(values?.length, 1, 'Missing or repeated ' + metric + ' in ' + name)
        if (index >= warmups) results[metric].push(values[0])
      }
    }
    for (const [metric, values] of Object.entries(results)) {
      record(report, name, metric, metric.endsWith('-per-call') ? 'ms/call' : 'ms', values)
    }
  }

  const generatedCompute = fixture('compute-generated')
  cliBuild(join(fixtures, 'compute.ts'), generatedCompute)
  const computeMetrics = ['loop-ms', 'array-ms', 'map-ms']
  measureProgram('compute-generated', generatedCompute, computeMetrics)
  measureProgram('compute-handwritten', fixture('compute'), computeMetrics)
  if (dll) measureProgram('bridge', join(fixtures, 'benchmark.ahk'),
    ['first-ms', 'scalar-ms-per-call', 'record-256-ms-per-call'])

  async function measureResident(name, file, interact) {
    console.log('Start ' + name)
    const startup = []
    const command = file.endsWith('.exe') ? file : ahk
    const args = file.endsWith('.exe') ? [errorOutput] : [errorOutput, file]
    for (let index = 0; index < count; index++) {
      const resident = start(command, args)
      try {
        const ms = await resident.ready()
        if (index >= warmups) startup.push(ms)
        if (index === count - 1) {
          console.log('Measure ' + name + ' idle resources')
          await delay(1000)
          const idle = readResources(native, fixtures, resident, idleSeconds * 1000)
          record(report, name, 'idle-cpu', 'ms', idle.get('cpu-ms'))
          record(report, name, 'idle-window', 'ms', idle.get('window-ms'))
          record(report, name, 'idle-private', 'bytes', idle.get('private-bytes'))
          if (interact) {
            const interactions = await interact(resident)
            for (const metric of ['hotkey-to-focus', 'edit-to-result', 'confirm-to-layout']) {
              const values = interactions.get(metric)
              assert.equal(values?.length, count, 'Missing workspace interaction samples')
              record(report, name, metric, 'ms', values.slice(warmups))
            }
          }
          await delay(1000)
          const after = readResources(native, fixtures, resident, 0)
          record(report, name, 'final-private', 'bytes', after.get('private-bytes'))
          record(report, name, 'peak-working-set', 'bytes', after.get('peak-working-set-bytes'))
        }
      } finally {
        await resident.stop()
      }
    }
    record(report, name, 'process-to-ready', 'ms', startup)
  }

  function buildResident(entry) {
    const directory = dirname(entry)
    copyFileSync(fixture('clock'), join(directory, 'clock.ahk'))
    copyFileSync(join(fixtures, 'clock.d.ahk.ts'), join(directory, 'clock.d.ahk.ts'))
    appendFileSync(entry, "\nimport { BenchReady } from './clock.ahk'\nBenchReady()\n")
    const script = join(directory, 'resident.ahk')
    cliBuild(entry, script)
    const executable = packager && join(directory, 'resident.exe')
    if (executable) cliBuild(entry, executable, ['--exe'])
    return { script, executable }
  }

  const handwrittenCounter = fixture('counter')
  record(report, 'counter-handwritten', 'script', 'bytes', [bytes(handwrittenCounter)])
  await measureResident('counter-handwritten', handwrittenCounter)
  const counter = buildResident(cases.counter)
  await measureResident('counter-script', counter.script)
  if (counter.executable) await measureResident('counter-exe', counter.executable)
  const workspace = buildResident(cases.workspace)
  await measureResident('workspace-stock-script', workspace.script)
  if (workspace.executable) await measureResident('workspace-stock-exe', workspace.executable)

  const acceptance = join(root, 'test', 'fixtures', 'workspace')
  const directory = join(scratch, 'workspace-controlled')
  mkdirSync(directory)
  for (const file of ['main.ts', 'palette.ts', 'windows.ts']) {
    copyFileSync(join(root, 'examples', 'workspace', file), join(directory, file))
  }
  for (const file of ['catalog.ts', 'fixture.ahk', 'fixture.d.ahk.ts', 'target.ahk']) {
    cpSync(join(acceptance, file), join(directory, file))
  }
  const controlled = buildResident(join(directory, 'main.ts'))
  async function interact(resident) {
    const target = join(directory, 'target.ahk')
    const first = start(ahk, [errorOutput, target, 'left'])
    const second = start(ahk, [errorOutput, target, 'right'])
    try {
      return parseMeasurements(native(fixture('workspace-drive'),
        [resident.pid, first.pid, second.pid, count].map(String), { timeout: 15_000 + count * 3000 }))
    } finally {
      await Promise.all([first.stop(), second.stop()])
    }
  }
  console.log('Measure workspace GUI with two controlled windows')
  await measureResident('workspace-controlled-script', controlled.script, interact)
}
