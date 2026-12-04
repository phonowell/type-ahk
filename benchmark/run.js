import assert from 'node:assert/strict'
import { cpSync, mkdirSync, mkdtempSync, rmSync, statSync, writeFileSync } from 'node:fs'
import { arch, cpus, platform, release, tmpdir, totalmem } from 'node:os'
import { join, dirname, resolve } from 'node:path'
import { fileURLToPath, pathToFileURL } from 'node:url'
import { parseArgs } from 'node:util'
import { run, record } from './report.js'
import { benchmarkWindows } from './windows.js'
import { benchmarkBrowser } from './browser.js'

const root = fileURLToPath(new URL('..', import.meta.url))
const cli = join(root, 'dist', 'cli.js')
const usage = pathToFileURL(join(root, 'benchmark', 'cli-usage.js')).href
const { values: options } = parseArgs({ options: {
  windows: { type: 'boolean', default: false },
  compare: { type: 'boolean', default: false },
  scenarios: { type: 'boolean', default: false },
  browser: { type: 'boolean', default: false },
  samples: { type: 'string', default: '20' },
  warmups: { type: 'string', default: '2' },
  'idle-seconds': { type: 'string', default: '60' },
  output: { type: 'string', default: 'dist/benchmark.json' },
  help: { type: 'boolean' },
} })
if (options.help) {
  console.log('Usage: pnpm benchmark [--windows | --compare | --scenarios] [--browser] [--samples 20] [--warmups 2] [--idle-seconds 60] [--output dist/benchmark.json]')
  process.exit(0)
}

function integer(name, minimum, maximum) {
  const value = Number(options[name])
  assert.ok(/^\d+$/.test(options[name]) && value >= minimum && value <= maximum,
    '--' + name + ' must be an integer between ' + minimum + ' and ' + maximum)
  return value
}

const samples = integer('samples', 1, 100)
const warmups = integer('warmups', 0, 20)
const idleSeconds = integer('idle-seconds', 1, 120)
if (options.windows || options.compare || options.scenarios) {
  assert.equal(platform(), 'win32', 'Windows benchmarks require Windows')
  assert.ok(process.env.AHK_EXE, 'Windows benchmarks require AHK_EXE')
}
assert.ok(Number(options.windows) + Number(options.compare) + Number(options.scenarios) <= 1,
  'Select one of --windows, --compare or --scenarios')
const binary = (path) => run('git', ['hash-object', path], { cwd: root })
const report = {
  schemaVersion: 1,
  collectedAt: new Date().toISOString(),
  revision: run('git', ['rev-parse', 'HEAD'], { cwd: root }),
  dirty: Boolean(run('git', ['status', '--porcelain', '--untracked-files=normal'], { cwd: root })),
  environment: {
    platform: platform(), release: release(), arch: arch(), node: process.version,
    cpu: cpus()[0]?.model, logicalCpus: cpus().length, memoryBytes: totalmem(),
    runnerImage: process.env.ImageOS, runnerImageVersion: process.env.ImageVersion,
  },
  options: { samples, warmups, idleSeconds, windows: options.windows || options.compare || options.scenarios,
    compare: options.compare, scenarios: options.scenarios, browser: options.browser },
  measurements: [],
  skipped: [],
}

const scratch = mkdtempSync(join(tmpdir(), 'type-ahk-benchmark-'))
function cliBuild(entry, output, flags = [], compiler = cli) {
  const start = performance.now()
  const result = run(process.execPath, ['--import', usage, compiler, entry, '-o', output, ...flags], {
    cwd: root, timeout: 65_000,
  })
  const wallMs = performance.now() - start
  const bytes = statSync(output).size
  assert.ok(bytes > 0, 'Empty compiler output ' + output)
  return { ...JSON.parse(result), wallMs, bytes }
}

function compileWorkload(name, entry) {
  console.log('Build ' + name)
  const results = []
  const output = join(dirname(entry), 'benchmark.ahk')
  for (let index = 0; index < warmups + samples; index++) {
    const result = cliBuild(entry, output)
    if (index >= warmups) results.push(result)
  }
  assert.equal(new Set(results.map(({ bytes }) => bytes)).size, 1, 'Unstable output size for ' + name)
  record(report, name, 'cli-wall', 'ms', results.map(({ wallMs }) => wallMs))
  record(report, name, 'cli-cpu', 'ms', results.map(({ cpuMs }) => cpuMs))
  if (results.every(({ peakRssKiB }) => peakRssKiB > 0)) {
    record(report, name, 'cli-peak-rss', 'KiB', results.map(({ peakRssKiB }) => peakRssKiB))
  } else {
    report.skipped.push({ workload: name, metric: 'cli-peak-rss', reason: 'Node returned zero maxRSS' })
  }
  record(report, name, 'ahk', 'bytes', [results[0].bytes])
  const debug = cliBuild(entry, join(dirname(entry), 'benchmark-debug.ahk'), ['--source-map'])
  record(report, name, 'ahk-source-map', 'bytes', [debug.bytes])
}

function createModuleGraph() {
  const directory = join(scratch, 'modules')
  const dependency = join(directory, 'node_modules', 'benchmark-source')
  mkdirSync(dependency, { recursive: true })
  writeFileSync(join(dependency, 'package.json'), JSON.stringify({
    name: 'benchmark-source', type: 'module', exports: './index.ts',
  }))
  writeFileSync(join(dependency, 'index.ts'), 'export const result = 1\n')
  for (let index = 99; index > 0; index--) {
    const specifier = index === 99 ? 'benchmark-source' : './module-' + (index + 1) + '.js'
    writeFileSync(join(directory, 'module-' + index + '.ts'),
      "import { result as next } from '" + specifier + "'\nexport const result = next + " + index + "\n")
  }
  const entry = join(directory, 'main.ts')
  writeFileSync(entry, "import { result } from './module-1.js'\nimport { FileAppend } from 'type-ahk/ahk'\nFileAppend(String(result), '*')\n")
  return entry
}

try {
  const cases = {}
  for (const example of ['counter', 'workspace']) {
    const directory = join(scratch, example)
    cpSync(join(root, 'examples', example), directory, {
      recursive: true, filter: (source) => !/\.(?:ahk|exe)$/.test(source),
    })
    cases[example] = join(directory, 'main.ts')
  }
  cases['modules-100'] = createModuleGraph()
  cpSync(join(root, 'benchmark', 'fixtures'), join(scratch, 'fixtures'), { recursive: true })
  cases.bridge = join(scratch, 'fixtures', 'bridge.ts')
  if (!options.compare && !options.scenarios) {
    for (const [name, entry] of Object.entries(cases)) compileWorkload(name, entry)
  }
  const playground = join(root, 'dist', 'playground.html')
  if ((!options.compare && !options.scenarios) || options.browser) {
    record(report, 'playground', 'offline-html', 'bytes', [statSync(playground).size])
  }
  if (options.browser) benchmarkBrowser({ report, playground, samples, warmups })
  if (report.options.windows) await benchmarkWindows({ root, scratch, cases, report, cliBuild, binary })
  const output = resolve(options.output)
  mkdirSync(dirname(output), { recursive: true })
  writeFileSync(output, JSON.stringify(report, null, 2) + '\n')
  console.log('Benchmark report written to ' + output)
} finally {
  rmSync(scratch, { recursive: true, force: true })
}
