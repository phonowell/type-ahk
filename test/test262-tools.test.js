import assert from 'node:assert/strict'
import { spawnSync } from 'node:child_process'
import { mkdtempSync, writeFileSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { fileURLToPath } from 'node:url'
import { test } from 'node:test'
import { revision } from './test262-scope.js'

const root = fileURLToPath(new URL('..', import.meta.url))

function run(script, args) {
  const result = spawnSync(process.execPath, [join(root, 'test', script), ...args], { encoding: 'utf8' })
  assert.equal(result.status, 0, result.stderr)
  return result.stdout
}

test('Test262 summaries keep failure messages and compare case sets', () => {
  const directory = mkdtempSync(join(tmpdir(), 'type-ahk-test262-tools-'))
  const reportPath = join(directory, 'test262-result.json')
  writeFileSync(reportPath, JSON.stringify({
    revision, shard: '1/1', filter: null, parseOnly: false, passed: 1, casesInCorpus: 2,
    results: [
      { path: 'language/pass.js', scope: 'included', status: 'passed' },
      { path: 'language/fail.js', scope: 'included', status: 'unexpected outcome', stderr: 'Error\nbad detail\nignored' },
    ],
  }))
  const summaryPath = join(directory, 'summary.json')
  const summary = JSON.parse(run('test262-report.js', [reportPath]))
  assert.equal(summary.passed, 1)
  assert.equal(summary.applicable, 2)
  assert.deepEqual(summary.failures, [
    { path: 'language/fail.js', status: 'unexpected outcome', message: 'Error bad detail' },
  ])

  const currentPath = join(directory, 'current.json')
  writeFileSync(currentPath, JSON.stringify({
    revision, files: 39977, applicable: 39977, passed: 38481, percentage: 100 * 38481 / 39977,
    counts: { passed: 38481 }, failures: [],
  }))
  const previousPath = join(directory, 'previous.json')
  writeFileSync(previousPath, JSON.stringify({
    revision, files: 39977, applicable: 39977, passed: 38480, percentage: 100 * 38480 / 39977,
    counts: { passed: 38480 }, failures: [{ path: 'language/fail.js', status: 'unexpected outcome', message: 'Error' }],
  }))
  const comparison = run('test262-compare.js', [previousPath, currentPath, '--fixed'])
  assert.match(comparison, /delta:\s+\+1/)
  assert.match(comparison, /fixed:\s+1/)
  assert.match(comparison, /language\/fail\.js/)
  assert.match(comparison, /regressed:\s+0/)
})

test('Test262 script and module prefixes preserve the hashbang and its terminator', async () => {
  const { prependHarness } = await import('./test262-harness.js')
  const prefix = '// @ts-nocheck\n"use strict";\n'
  for (const end of ['\n', '\r', '\r\n', '\u2028', '\u2029']) {
    const first = '#!host' + end
    assert.equal(prependHarness(first + 'run()', prefix), first + prefix + 'run()')
  }
  assert.equal(prependHarness('#!host', prefix), '#!host\n' + prefix)
  assert.equal(prependHarness(' #!invalid', prefix), prefix + ' #!invalid')
})

test('EE7 the host installs the HTMLDDA object only when requested', async () => {
  const { test262BufferHost } = await import('./test262-harness.js')
  assert.doesNotMatch(test262BufferHost(), /HtmlDdaHost/)
  assert.match(test262BufferHost(true), /IsHTMLDDA: HtmlDdaHost\(\)/)
  assert.match(test262BufferHost(true), /detachArrayBuffer\(buffer\)/)
})

test('EE13 host precompiles literal scripts and checks outer declarations', async () => {
  const { scriptHost } = await import('./test262-scripts.js')
  assert.equal(scriptHost('$262.evalScript(source)'), '')
  assert.match(scriptHost('let y; $262.evalScript("var x; var y;")'), /throw new SyntaxError/)
  const code = scriptHost('$262.evalScript("function f(){return 1}" + "function f(){return 2}")')
  assert.match(code, /ScriptHostDeclare\(\[\], \[\], \[\["f", \(function f\(\)\{return 2\}/)
})
