import { spawnSync } from 'node:child_process'
import { closeSync, existsSync, mkdirSync, mkdtempSync, openSync, readFileSync, readdirSync, rmSync, writeFileSync, writeSync } from 'node:fs'
import { availableParallelism, tmpdir } from 'node:os'
import { dirname, isAbsolute, join, relative, resolve } from 'node:path'
import { parseArgs } from 'node:util'
import { isMainThread, parentPort, Worker, workerData } from 'node:worker_threads'
import { scriptHost } from './test262-scripts.js'
import { moduleRequests } from './test262-imports.js'
import { javaScriptGrammar } from '../dist/frontend/javascript-grammar.js'
import { compile } from '../dist/index.js'
import { inventory, revision } from './test262-scope.js'
import { adaptDefaultHarness, prependHarness, test262BufferHost } from './test262-harness.js'
import { verifyParseFailure } from './test262-parse.js'

const args = isMainThread ? parseArgs({
  allowPositionals: true,
  options: {
    inventory: { type: 'boolean' }, 'parse-only': { type: 'boolean' }, filter: { type: 'string', multiple: true }, shard: { type: 'string', default: '1/1' },
    revision: { type: 'string' }, 'progress-file': { type: 'string' },
    workers: { type: 'string', default: String(Math.min(2, availableParallelism())) },
  },
}) : workerData.args
const { positionals: [directory], values } = args
const match = /^([1-9]\d*)\/([1-9]\d*)$/.exec(values.shard)
const concurrency = Number(values.workers)
if (!directory || !match || Number(match[1]) > Number(match[2]) || !Number.isSafeInteger(concurrency) || concurrency < 1) {
  throw new Error('Usage: node test/test262.js <pinned Test262 checkout> [--inventory] [--parse-only] [--filter <path fragment>] [--shard 1/1] [--workers 2]')
}
const root = resolve(directory)
const interpreter = process.env.AHK_EXE
const marker = '__TYPE_AHK_TEST262_THROW__:'
const reportError = (hasHarnessError) => `
#Warn All, StdOut
#Warn LocalSameAsGlobal, Off
#Warn Unreachable, Off
OnError(type_ahk_test262_error)
type_ahk_test262_error(error, *) {
    kind := Type(error)${hasHarnessError ? `
    if IsSet(ts_Test262Error) && IsObject(error) && ObjGetBase(error) == ts_Test262Error.Prototype
        kind := "Test262Error"` : ''}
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
        if HasProp(error, "ts_runtime_errorFields") {
            messageMember := error.ts_runtime_errorFields.Get("message", "")
            if messageMember != "" && HasProp(error, messageMember)
                detail := error.%messageMember%
        } else if HasProp(error, "Message")
            detail := error.Message
        if HasProp(error, "Line")
            detail .= " at AHK line " . error.Line
    }
    FileAppend("${marker}" . kind . Chr(10) . detail . Chr(10), "**", "UTF-8-RAW")
    ExitApp(70)
}
`

function moduleWorkspace(sourceFile, source, prefix, workspace, goal) {
  const testRoot = join(root, 'test')
  const pending = new Map([[sourceFile, source]])
  // A script and a module fetched from its own URL have separate evaluation records.
  const entry = join(workspace, relative(testRoot, sourceFile).replace(/\.js$/, goal === 'script' ? '.script.ts' : '.ts'))
  const loaded = new Set()
  for (const [file, text] of pending) {
    loaded.add(file)
    const local = join(workspace, relative(testRoot, file).replace(/\.js$/, '.ts'))
    mkdirSync(dirname(local), { recursive: true })
    const parsed = /\\u|<!--|-->/u.test(text) ? javaScriptGrammar(file, text, file === sourceFile ? goal : 'module') : text
    const input = typeof parsed === 'string' ? parsed : text
    if (file === sourceFile) writeFileSync(entry, prependHarness(input, prefix))
    if (file !== sourceFile || goal === 'script' && source.includes('import'))
      writeFileSync(local, prependHarness(input, '// @ts-nocheck\n') + (file === sourceFile ? '\nexport {}\n' : ''))
    const { specifiers, computed } = moduleRequests(file, text)
    if (computed) {
      // Sibling fixtures are available to computed imports even when they
      // have no literal specifier for preProcessFile to discover.
      for (const name of readdirSync(dirname(file))) {
        if (!name.endsWith('_FIXTURE.js')) continue
        const fixture = join(dirname(file), name)
        if (!pending.has(fixture)) pending.set(fixture, readFileSync(fixture, 'utf8'))
      }
    }
    for (const fileName of specifiers) {
      const dependency = resolve(dirname(file), fileName)
      const outside = relative(testRoot, dependency)
      if (!/^\.\.?[\/\\]/.test(fileName) || outside.startsWith('..') || isAbsolute(outside) ||
          !dependency.endsWith('.js') || !existsSync(dependency)) continue
      if (!loaded.has(dependency)) pending.set(dependency, readFileSync(dependency, 'utf8'))
    }
  }
  return entry
}

function execute(test, folder) {
  if (test.scope !== 'included') {
    return { status: test.scope === 'review' ? 'adaptation failure' : test.scope }
  }
  const file = join(root, 'test', test.path)
  const source = readFileSync(file, 'utf8')
  if (test.negative?.phase === 'parse') return verifyParseFailure(test, file, source, folder)
  const asynchronous = test.flags.includes('async')
  const harness = test.mode === 'raw' ? new Set() : new Set(['assert.js', 'sta.js', ...test.includes])
  if (asynchronous) harness.add('doneprintHandle.js')
  const prelude = [...harness].map(name => adaptDefaultHarness(name, readFileSync(join(root, 'harness', name), 'utf8'))).join('\n')
  const usesHostPrint = harness.has('doneprintHandle.js') || /\bprint\b/u.test(source) && !/\b(?:function|let|const|var)\s+print\b/u.test(source)
  const strict = test.mode === 'strict' ? '"use strict";\n' : ''
  const hostPrint = usesHostPrint
    ? 'import { FileAppend } from "type-ahk/ahk"; function print(text: string) { FileAppend(text + "\\n", "*"); }\n'
    : ''
  const htmlDda = test.features.includes('IsHTMLDDA')
  const needsBuffer = harness.has('detachArrayBuffer.js') || /\$262\.detachArrayBuffer\b/.test(source)
  const scripts = test.mode === 'module' ? '' : scriptHost(source)
  const scriptImport = scripts ? 'import { ScriptHostDeclare, ScriptHostInitialize } from "./script-host.ahk";\n' : ''
  const bufferHost = needsBuffer || htmlDda || scripts ? test262BufferHost(htmlDda, scripts) : ''
  const host = htmlDda ? 'import { HtmlDdaHost } from "./html-dda.ahk";\n' : ''
  const prefix = '// @ts-nocheck\n' + strict + hostPrint + host + scriptImport + bufferHost + prelude + '\n'
  const workspace = join(folder, 'source')
  const script = join(folder, 'test.ahk')
  rmSync(workspace, { recursive: true, force: true })
  const entry = moduleWorkspace(file, source, prefix, workspace, test.mode === 'module' ? 'module' : 'script')
  if (scripts) {
    writeFileSync(join(dirname(entry), 'script-host.d.ahk.ts'),
      'export declare function ScriptHostDeclare(lexical: any, variables: any, functions: any): void;\n' +
      'export declare function ScriptHostInitialize(key: string, value: any): void;')
    writeFileSync(join(dirname(entry), 'script-host.ahk'), readFileSync(new URL('./script-host.ahk', import.meta.url)))
  }
  if (htmlDda) {
    writeFileSync(join(dirname(entry), 'html-dda.d.ahk.ts'), 'export declare function HtmlDdaHost(): any')
    writeFileSync(join(dirname(entry), 'html-dda.ahk'), readFileSync(new URL('./html-dda.ahk', import.meta.url)))
  }
  const result = compile({ entry, output: script, javaScriptSourceType: test.mode === 'module' ? 'module' : 'script' })
  if (test.negative?.phase === 'resolution') {
    if (test.negative.type === 'SyntaxError' && !result.ok && result.diagnostics.some(item => item.code === 'AHK1011')) {
      return { status: 'passed' }
    }
    return { status: 'unexpected outcome', reason: 'Expected a static module link failure',
      ...(!result.ok && { diagnostic: result.diagnostics[0] }) }
  }
  if (!result.ok) {
    const diagnostic = result.diagnostics[0]
    return {
      status: diagnostic?.line && diagnostic.line < prefix.split('\n').length ? 'harness rejection' : 'compiler rejection',
      diagnostic,
    }
  }
  if (result.javaScriptPackages) return { status: 'adaptation failure', reason: 'Compilation selected a JavaScript package' }
  const observeModules = result.code.includes('ts_runtime_moduleErrorObserver(value := unset) {')
    ? 'ts_runtime_moduleErrorObserver(type_ahk_test262_error)\n' : ''
  const agent = test.flags.includes('CanBlockIsFalse') && result.code.includes('ts_runtime_agentCanSuspend(enabled := unset)')
    ? 'ts_runtime_agentCanSuspend(false)\n' : ''
  writeFileSync(script, '\ufeff' + result.code.replace('#Requires AutoHotkey v2.0\n', '$&' + reportError(harness.has('sta.js')) + observeModules + agent))
  // Generated property-escape cases build strings spanning the whole Unicode
  // code space before executing their assertions.
  const timeout = test.path.startsWith('built-ins/RegExp/property-escapes/generated/') &&
    test.includes.includes('regExpUtils.js') ? 30_000 : 10_000
  const start = performance.now()
  const run = spawnSync(interpreter, ['/ErrorStdOut=UTF-8', script], {
    cwd: dirname(script), encoding: 'utf8', timeout, windowsHide: true,
  })
  const runtimeMs = Math.round(performance.now() - start)
  const stdout = run.stdout?.replaceAll('\r\n', '\n').trim()
  const stderr = run.stderr?.replaceAll('\r\n', '\n').trim()
  if (run.error) return { status: 'execution failure', reason: run.error.message, runtimeMs, stdout, stderr }
  if (test.negative) {
    if (run.status === 70 && !stdout && stderr?.split('\n', 1)[0] === marker + test.negative.type) return { status: 'passed', runtimeMs }
  } else if (run.status === 0 && !stderr && stdout === (asynchronous ? 'Test262:AsyncTestComplete' : '')) {
    return { status: 'passed', runtimeMs }
  }
  return { status: 'unexpected outcome', exitCode: run.status, runtimeMs, stdout, stderr }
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
  if (!values.inventory && !values['parse-only'] && (!interpreter || !existsSync(interpreter) || process.platform !== 'win32')) {
    throw new Error('Set AHK_EXE to the AutoHotkey v2 executable on Windows, or pass --inventory or --parse-only.')
  }
  const corpus = inventory(root)
  const rows = corpus.filter(({ negative }) => !values['parse-only'] || negative?.phase === 'parse')
    .filter(({ path }) => !values.filter || values.filter.some(fragment => path.includes(fragment)))
    .filter((_, index) => index % Number(match[2]) === Number(match[1]) - 1)
  const results = values.inventory ? rows : await runShard(rows)
  const attempted = results.filter(({ scope }) => scope === 'included' || scope === 'review').length
  const passed = results.filter(({ status }) => status === 'passed').length
  const counts = Object.fromEntries([...Map.groupBy(results, row => row.status ?? row.scope)]
    .map(([status, group]) => [status, group.length]))
  console.log(JSON.stringify({
    revision, shard: values.shard, filter: values.filter, parseOnly: values['parse-only'] ?? false, casesInCorpus: corpus.length, attempted,
    passed: values.inventory ? null : passed,
    percentage: !values.inventory && attempted ? 100 * passed / attempted : null, counts, results,
  }, null, 2))
}

if (isMainThread) await main()
else runCases(workerData.rows, result => parentPort.postMessage(result))
