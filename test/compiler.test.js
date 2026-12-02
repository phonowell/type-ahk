import assert from 'node:assert/strict'
import { spawnSync } from 'node:child_process'
import { cpSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { fileURLToPath } from 'node:url'
import { test } from 'node:test'
import { compile } from '../dist/index.js'

const fixtures = fileURLToPath(new URL('./fixtures/', import.meta.url))
const cli = fileURLToPath(new URL('../dist/cli.js', import.meta.url))

function workspace(t) {
  const path = mkdtempSync(join(tmpdir(), 'type-ahk-'))
  t.after(() => rmSync(path, { recursive: true, force: true }))
  return path
}

function assertCode(entry) {
  const result = compile({ entry })
  assert.equal(result.ok, true, JSON.stringify(result))
  return result.code
}

test('N1 emits shared dependencies once before their importers', () => {
  const code = assertCode(join(fixtures, 'modules/main.ts'))
  assert.match(code, /^#Requires AutoHotkey v2\.0[\r\n]/)
  assert.equal(code.match(/shared initialized/g)?.length, 1)
  assert.ok(code.indexOf('shared initialized') < code.indexOf('"left"'))
  assert.match(code, /ts_format\("left"\)|ts_left\("left"\)/)
})

test('N2–N4 compile closure, expression and callback fixtures', () => {
  for (const name of ['closures', 'expressions', 'callbacks', 'callback-lifetime']) {
    assert.ok(assertCode(join(fixtures, name + '.ts')).length > 100)
  }
})

test('N5 diagnoses a construct in the module that contains it', (t) => {
  const root = workspace(t)
  writeFileSync(join(root, 'entry.ts'), 'import "./unsupported.js"\n')
  const entry = join(root, 'entry.ts')
  const dependency = join(root, 'unsupported.ts')
  writeFileSync(dependency, '\nconst values = [1, 2, 3]\n')
  const result = compile({ entry })
  assert.equal(result.ok, false)
  assert.deepEqual(result.diagnostics.map(({ code, file, line, column }) => ({ code, file, line, column })), [
    { code: 'AHK1001', file: dependency, line: 2, column: 16 },
  ])
})

test('N5 diagnoses cycles and TypeScript errors', (t) => {
  const root = workspace(t)
  const entry = join(root, 'entry.ts')
  const dependency = join(root, 'dependency.ts')
  writeFileSync(entry, 'import "./dependency.js"\n')
  writeFileSync(dependency, 'import "./entry.js"\n')
  let result = compile({ entry })
  assert.equal(result.ok, false)
  assert.equal(result.diagnostics[0].code, 'AHK1002')
  assert.equal(result.diagnostics[0].file, dependency)
  writeFileSync(dependency, 'const text: string = false\n')
  result = compile({ entry })
  assert.equal(result.ok, false)
  assert.equal(result.diagnostics[0].code, 'TS2322')
})

test('N5 CLI handles errors and writes BOM only on successful compilation', (t) => {
  const root = workspace(t)
  const entry = join(root, 'entry.ts')
  const output = join(root, 'entry.ahk')
  writeFileSync(output, 'previous output')
  writeFileSync(entry, 'const x = { value: 1 }\n')
  const failed = spawnSync(process.execPath, [cli, entry], { encoding: 'utf8' })
  assert.equal(failed.status, 1)
  assert.match(failed.stderr, /entry\.ts:1:11.*AHK1001/)
  assert.equal(readFileSync(output, 'utf8'), 'previous output')
  assert.equal(spawnSync(process.execPath, [cli, entry, '-o']).status, 2)
  writeFileSync(entry, 'const x = 1\n')
  const success = spawnSync(process.execPath, [cli, entry], { encoding: 'utf8' })
  assert.equal(success.status, 0, success.stderr)
  assert.equal(readFileSync(output, 'utf8').charCodeAt(0), 0xfeff)
})

test('N6 output is deterministic across directories', (t) => {
  const root = workspace(t)
  cpSync(join(fixtures, 'modules'), root, { recursive: true })
  assert.equal(assertCode(join(fixtures, 'modules/main.ts')), assertCode(join(root, 'main.ts')))
})
