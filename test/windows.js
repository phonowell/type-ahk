import assert from 'node:assert/strict'
import { spawnSync } from 'node:child_process'
import { mkdtempSync, rmSync, writeFileSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { fileURLToPath } from 'node:url'
import { compile } from '../dist/index.js'

const interpreter = process.env.AHK_EXE
assert.ok(interpreter, 'Set AHK_EXE to the AutoHotkey v2 executable.')
const temp = mkdtempSync(join(tmpdir(), 'type-ahk-runtime-'))
const cases = [
  ['modules/main', 'shared initialized\nloaded left\nloaded right\n'],
  ['closures', 'shadow\nclosures ok\n'],
  ['expressions', '中文 "hi" ` 😀\tÅ\r\nexpressions ok\n'],
  ['callbacks', 'callbacks ok\n'],
  ['callback-lifetime', 'callback identity ok\n'],
]

const reportErrors = `
OnError(type_ahk_test_report)
type_ahk_test_report(error, *) {
    FileAppend(error.Message . " at line " . error.Line . Chr(10), "**", "UTF-8-RAW")
    ExitApp(70)
}
`

const failures = []
try {
  for (const [name, expected] of cases) {
    const entry = fileURLToPath(new URL('./fixtures/' + name + '.ts', import.meta.url))
    const result = compile({ entry })
    assert.equal(result.ok, true, JSON.stringify(result))
    const script = join(temp, name.replace('/', '-') + '.ahk')
    const source = result.code.replace('#Requires AutoHotkey v2.0\n', '#Requires AutoHotkey v2.0\n' + reportErrors)
    writeFileSync(script, '\ufeff' + source, 'utf8')

    const run = spawnSync(interpreter, ['/ErrorStdOut=UTF-8', script], {
      encoding: 'utf8',
      timeout: 10_000,
      windowsHide: true,
    })
    const output = (run.stdout ?? '').replace(/\r\n/g, '\n')
    try {
      assert.equal(run.status, 0, [run.error?.message, run.stdout, run.stderr].filter(Boolean).join('\n'))
      assert.equal(output, expected.replace(/\r\n/g, '\n'))
      console.log('PASS ' + name)
    } catch (error) {
      failures.push(name)
      console.error('FAIL ' + name, error.message)
    }
  }
} finally {
  rmSync(temp, { recursive: true, force: true })
}

assert.deepEqual(failures, [], 'Windows runtime cases failed')
