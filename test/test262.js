import { spawnSync } from 'node:child_process'
import { closeSync, existsSync, mkdirSync, mkdtempSync, openSync, readFileSync, rmSync, writeFileSync, writeSync } from 'node:fs'
import { availableParallelism, tmpdir } from 'node:os'
import { dirname, isAbsolute, join, relative, resolve } from 'node:path'
import { parseArgs } from 'node:util'
import { isMainThread, parentPort, Worker, workerData } from 'node:worker_threads'
import ts from 'typescript'
import { compile } from '../dist/index.js'
import { inventory, revision } from './test262-scope.js'
import { adaptDefaultHarness } from './test262-harness.js'

const args = isMainThread ? parseArgs({
  allowPositionals: true,
  options: {
    inventory: { type: 'boolean' }, filter: { type: 'string', multiple: true }, shard: { type: 'string', default: '1/1' },
    revision: { type: 'string' }, 'progress-file': { type: 'string' },
    workers: { type: 'string', default: String(Math.min(2, availableParallelism())) },
  },
}) : workerData.args
const { positionals: [directory], values } = args
const match = /^([1-9]\d*)\/([1-9]\d*)$/.exec(values.shard)
const concurrency = Number(values.workers)
if (!directory || !match || Number(match[1]) > Number(match[2]) || !Number.isSafeInteger(concurrency) || concurrency < 1) {
  throw new Error('Usage: node test/test262.js <pinned Test262 checkout> [--inventory] [--filter <path fragment>] [--shard 1/1] [--workers 2]')
}
const root = resolve(directory)
const interpreter = process.env.AHK_EXE
const marker = '__TYPE_AHK_TEST262_THROW__:'
const reportError = `
#Warn All, StdOut
#Warn LocalSameAsGlobal, Off
#Warn Unreachable, Off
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
    detail := ""
    try {
        if HasProp(error, "Message")
            detail := error.Message
        if HasProp(error, "Line")
            detail .= " at AHK line " . error.Line
    }
    FileAppend("${marker}" . kind . Chr(10) . detail . Chr(10), "**", "UTF-8-RAW")
    ExitApp(70)
}
`

function moduleWorkspace(sourceFile, source, prefix, workspace) {
  const testRoot = join(root, 'test')
  const pending = new Map([[sourceFile, source]])
  const loaded = new Set()
  for (const [file, text] of pending) {
    loaded.add(file)
    const local = join(workspace, relative(testRoot, file).replace(/\.js$/, '.ts'))
    mkdirSync(dirname(local), { recursive: true })
    writeFileSync(local, (file === sourceFile ? prefix : '// @ts-nocheck\n') + text)
    for (const { fileName } of ts.preProcessFile(text, true, true).importedFiles) {
      const dependency = resolve(dirname(file), fileName)
      const outside = relative(testRoot, dependency)
      if (!/^\.\.?[\/\\]/.test(fileName) || outside.startsWith('..') || isAbsolute(outside) ||
          !dependency.endsWith('.js') || !existsSync(dependency)) return undefined
      if (!loaded.has(dependency)) pending.set(dependency, readFileSync(dependency, 'utf8'))
    }
  }
  return join(workspace, relative(testRoot, sourceFile).replace(/\.js$/, '.ts'))
}

function verifyParseFailure(test, file, source, folder) {
  const prefix = test.mode === 'strict' ? '"use strict";\n' : ''
  const original = ts.createSourceFile(file, prefix + source, ts.ScriptTarget.ES2024, true, ts.ScriptKind.JS)
  const syntaxErrors = new Set(original.parseDiagnostics.map(({ code, start }) => {
    const { line, character } = original.getLineAndCharacterOfPosition(start)
    return `TS${code}:${line + 2}:${character + 1}`
  }))
  if (test.negative.type !== 'SyntaxError' || !syntaxErrors.size) {
    return { status: 'adaptation failure', reason: 'Early errors without a TypeScript parser diagnostic' }
  }
  const entry = join(folder, 'parse.ts')
  writeFileSync(entry, '// @ts-nocheck\n' + prefix + source)
  const result = compile({ entry })
  if (!result.ok && result.diagnostics.some(({ code, line, column }) => syntaxErrors.has(`${code}:${line}:${column}`))) {
    return { status: 'passed' }
  }
  return { status: 'unexpected outcome', reason: 'The compiler did not reject the expected parse error' }
}

function execute(test, folder) {
  if (test.scope !== 'included') {
    return { status: test.scope === 'review' ? 'adaptation failure' : test.scope }
  }
  const file = join(root, 'test', test.path)
  const source = readFileSync(file, 'utf8')
  if (test.negative?.phase === 'parse') return verifyParseFailure(test, file, source, folder)
  if (test.negative?.phase === 'resolution') {
    return { status: 'adaptation failure', reason: 'Negative module-resolution phase' }
  }
  const asynchronous = test.flags.includes('async')
  const harness = test.mode === 'raw' ? new Set() : new Set(['assert.js', 'sta.js', ...test.includes])
  if (asynchronous) harness.add('doneprintHandle.js')
  const prelude = [...harness].map(name => adaptDefaultHarness(name, readFileSync(join(root, 'harness', name), 'utf8'))).join('\n')
  const usesHostPrint = harness.has('doneprintHandle.js')
  const strict = test.mode === 'strict' ? '"use strict";\n' : ''
  const hostPrint = usesHostPrint
    ? 'import { FileAppend } from "type-ahk/ahk"; function print(text: string) { FileAppend(text + "\\n", "*"); }\n'
    : ''
  const prefix = '// @ts-nocheck\n' + strict + hostPrint + prelude + '\n'
  const workspace = join(folder, 'source')
  const script = join(folder, 'test.ahk')
  rmSync(workspace, { recursive: true, force: true })
  const entry = moduleWorkspace(file, source, prefix, workspace)
  if (!entry) return { status: 'adaptation failure', reason: 'Unsupported Test262 module specifier' }
  const result = compile({ entry, output: script })
  if (!result.ok) {
    const diagnostic = result.diagnostics[0]
    return {
      status: diagnostic?.line && diagnostic.line < prefix.split('\n').length ? 'harness rejection' : 'compiler rejection',
      diagnostic,
    }
  }
  if (result.javaScriptPackages) return { status: 'adaptation failure', reason: 'Compilation selected a JavaScript package' }
  writeFileSync(script, '\ufeff' + result.code.replace('#Requires AutoHotkey v2.0\n', '$&' + reportError))
  const run = spawnSync(interpreter, ['/ErrorStdOut=UTF-8', script], {
    cwd: dirname(script), encoding: 'utf8', timeout: 5_000, windowsHide: true,
  })
  const stdout = run.stdout?.replaceAll('\r\n', '\n').trim()
  const stderr = run.stderr?.replaceAll('\r\n', '\n').trim()
  if (run.error) return { status: 'execution failure', reason: run.error.message, stdout, stderr }
  if (test.negative) {
    if (run.status === 70 && !stdout && stderr?.split('\n', 1)[0] === marker + test.negative.type) return { status: 'passed' }
  } else if (run.status === 0 && !stderr && stdout === (asynchronous ? 'Test262:AsyncTestComplete' : '')) {
    return { status: 'passed' }
  }
  return { status: 'unexpected outcome', exitCode: run.status, stdout, stderr }
}

function runCases(rows, onResult) {
  const folder = mkdtempSync(join(tmpdir(), 'type-ahk-test262-'))
  try {
    for (const test of rows) {
      let result
      try {
        result = { ...test, ...execute(test, folder) }
      } catch (error) {
        result = { ...test, status: 'execution failure', reason: String(error) }
      }
      onResult(result)
    }
  } finally {
    rmSync(folder, { recursive: true, force: true })
  }
}

function startWorker(rows, onResult) {
  return new Promise((resolveWorker, reject) => {
    const worker = new Worker(new URL(import.meta.url), { workerData: { args, rows } })
    worker.on('message', onResult)
    worker.once('error', reject)
    worker.once('exit', code => code ? reject(new Error('Test262 worker exited with code ' + code)) : resolveWorker())
  })
}

async function runShard(rows) {
  const progress = values['progress-file'] ? openSync(values['progress-file'], 'w') : undefined
  const results = new Map()
  const save = result => {
    results.set(result.path, result)
    if (progress !== undefined) writeSync(progress, JSON.stringify(result) + '\n')
  }
  try {
    const size = Math.min(concurrency, rows.length)
    if (size < 2) runCases(rows, save)
    else {
      const work = Array.from({ length: size }, () => [])
      rows.forEach((test, index) => work[index % size].push(test))
      const outcomes = await Promise.allSettled(work.map(batch => startWorker(batch, save)))
      const failure = outcomes.find(result => result.status === 'rejected')
      if (failure) throw failure.reason
    }
    if (rows.some(({ path }) => !results.has(path))) throw new Error('Test262 worker output is incomplete')
    return rows.map(({ path }) => results.get(path))
  } finally {
    if (progress !== undefined) closeSync(progress)
  }
}

async function main() {
  const checkout = spawnSync('git', ['rev-parse', 'HEAD'], { cwd: root, encoding: 'utf8', windowsHide: true })
  const actualRevision = checkout.status === 0 ? checkout.stdout.trim() : values.revision
  if (actualRevision !== revision) throw new Error('Test262 revision must be ' + revision)
  if (!values.inventory && (!interpreter || !existsSync(interpreter) || process.platform !== 'win32')) {
    throw new Error('Set AHK_EXE to the AutoHotkey v2 executable on Windows, or pass --inventory.')
  }
  const corpus = inventory(root)
  const rows = corpus.filter(({ path }) => !values.filter || values.filter.some(fragment => path.includes(fragment)))
    .filter((_, index) => index % Number(match[2]) === Number(match[1]) - 1)
  const results = values.inventory ? rows : await runShard(rows)
  const attempted = results.filter(({ scope }) => scope === 'included' || scope === 'review').length
  const passed = results.filter(({ status }) => status === 'passed').length
  const counts = Object.fromEntries([...Map.groupBy(results, row => row.status ?? row.scope)]
    .map(([status, group]) => [status, group.length]))
  console.log(JSON.stringify({
    revision, shard: values.shard, filter: values.filter, casesInCorpus: corpus.length, attempted,
    passed: values.inventory ? null : passed,
    percentage: !values.inventory && attempted ? 100 * passed / attempted : null, counts, results,
  }, null, 2))
}

if (isMainThread) await main()
else runCases(workerData.rows, result => parentPort.postMessage(result))
