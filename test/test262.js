import { spawnSync } from 'node:child_process'
import { existsSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { dirname, join, resolve } from 'node:path'
import { parseArgs } from 'node:util'
import ts from 'typescript'
import { compile } from '../dist/index.js'
import { inventory, revision } from './test262-scope.js'
import { adaptDefaultHarness } from './test262-harness.js'

const { positionals: [directory], values } = parseArgs({
  allowPositionals: true,
  options: {
    inventory: { type: 'boolean' }, filter: { type: 'string' }, shard: { type: 'string', default: '1/1' },
    revision: { type: 'string' },
  },
})
const match = /^([1-9]\d*)\/([1-9]\d*)$/.exec(values.shard)
if (!directory || !match || Number(match[1]) > Number(match[2])) {
  throw new Error('Usage: node test/test262.js <pinned Test262 checkout> [--inventory] [--filter <path fragment>] [--shard 1/1]')
}
const root = resolve(directory)
const checkout = spawnSync('git', ['rev-parse', 'HEAD'], { cwd: root, encoding: 'utf8', windowsHide: true })
const actualRevision = checkout.status === 0 ? checkout.stdout.trim() : values.revision
if (actualRevision !== revision) throw new Error('Test262 revision must be ' + revision)
const interpreter = process.env.AHK_EXE
if (!values.inventory && (!interpreter || !existsSync(interpreter) || process.platform !== 'win32')) {
  throw new Error('Set AHK_EXE to the AutoHotkey v2 executable on Windows, or pass --inventory.')
}

const corpus = inventory(root)
const rows = corpus.filter(({ path }) => !values.filter || path.includes(values.filter))
  .filter((_, index) => index % Number(match[2]) === Number(match[1]) - 1)
const folder = mkdtempSync(join(tmpdir(), 'type-ahk-test262-'))
const marker = '__TYPE_AHK_TEST262_THROW__:'
const reportError = `
#Warn All, StdOut
#Warn LocalSameAsGlobal, Off
OnError(type_ahk_test262_error)
type_ahk_test262_error(error, *) {
    kind := Type(error)
    switch kind {
        case "UnsetError", "UnsetItemError": kind := "ReferenceError"
        case "ts_runtime_RangeError": kind := "RangeError"
        case "ts_runtime_SyntaxError": kind := "SyntaxError"
        case "ts_runtime_EvalError": kind := "EvalError"
        case "ts_runtime_URIError": kind := "URIError"
        case "ts_runtime_AggregateError": kind := "AggregateError"
    }
    FileAppend("${marker}" . kind . Chr(10), "**", "UTF-8-RAW")
    ExitApp(70)
}
`

function execute(test) {
  if (test.scope !== 'included') {
    return { status: test.scope === 'review' ? 'adaptation failure' : test.scope }
  }
  const file = join(root, 'test', test.path)
  const source = readFileSync(file, 'utf8')
  if (test.negative && test.negative.phase !== 'runtime') {
    return { status: 'adaptation failure', reason: 'Negative parse or module-resolution phase' }
  }
  if (ts.preProcessFile(source, true, true).importedFiles.length) {
    return { status: 'adaptation failure', reason: 'Requires module or module fixture loading' }
  }
  const harness = test.mode === 'raw' ? [] : ['assert.js', 'sta.js', ...test.includes]
  const prelude = harness.map(name => adaptDefaultHarness(name, readFileSync(join(root, 'harness', name), 'utf8'))).join('\n')
  const asynchronous = test.flags.includes('async')
  const usesHostPrint = asynchronous || harness.includes('doneprintHandle.js')
  const strict = test.mode === 'strict' ? '"use strict";\n' : ''
  const hostPrint = usesHostPrint
    ? 'import { FileAppend } from "type-ahk/ahk"; function print(text: string) { FileAppend(text + "\\n", "*"); }\n'
    : ''
  const prefix = '// @ts-nocheck\n' + strict + hostPrint + prelude + '\n'
  const entry = join(folder, 'test.ts')
  writeFileSync(entry, prefix + source)
  const result = compile({ entry })
  if (!result.ok) {
    const diagnostic = result.diagnostics[0]
    return {
      status: diagnostic?.line && diagnostic.line < prefix.split('\n').length ? 'harness rejection' : 'compiler rejection',
      diagnostic,
    }
  }
  if (result.javaScriptPackages) return { status: 'adaptation failure', reason: 'Compilation selected a JavaScript package' }
  const script = join(folder, 'test.ahk')
  writeFileSync(script, '\ufeff' + result.code.replace('#Requires AutoHotkey v2.0\n', '$&' + reportError))
  const run = spawnSync(interpreter, ['/ErrorStdOut=UTF-8', script], {
    cwd: dirname(script), encoding: 'utf8', timeout: 5_000, windowsHide: true,
  })
  const stdout = run.stdout?.replaceAll('\r\n', '\n').trim()
  const stderr = run.stderr?.replaceAll('\r\n', '\n').trim()
  if (run.error) return { status: 'execution failure', reason: run.error.message, stdout, stderr }
  if (test.negative) {
    if (run.status === 70 && !stdout && stderr === marker + test.negative.type) return { status: 'passed' }
  } else if (run.status === 0 && !stderr && stdout === (asynchronous ? 'Test262:AsyncTestComplete' : '')) {
    return { status: 'passed' }
  }
  return { status: 'unexpected outcome', exitCode: run.status, stdout, stderr }
}

try {
  const results = rows.map(test => {
    if (values.inventory) return test
    try {
      return { ...test, ...execute(test) }
    } catch (error) {
      return { ...test, status: 'execution failure', reason: String(error) }
    }
  })
  const attempted = results.filter(({ scope }) => scope === 'included' || scope === 'review').length
  const passed = results.filter(({ status }) => status === 'passed').length
  const counts = Object.fromEntries([...Map.groupBy(results, row => row.status ?? row.scope)]
    .map(([status, group]) => [status, group.length]))
  console.log(JSON.stringify({
    revision, shard: values.shard, filter: values.filter, attempted, passed: values.inventory ? null : passed,
    percentage: !values.inventory && attempted ? 100 * passed / attempted : null, counts, results,
  }, null, 2))
} finally {
  rmSync(folder, { recursive: true, force: true })
}
