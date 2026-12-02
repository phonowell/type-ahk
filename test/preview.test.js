import assert from 'node:assert/strict'
import { spawnSync } from 'node:child_process'
import { mkdtempSync, readFileSync, rmSync, writeFileSync } from 'node:fs'
import { once } from 'node:events'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { fileURLToPath } from 'node:url'
import { test } from 'node:test'
import { createPreviewServer } from '../preview/server.js'

test('P2, P3 preview returns CLI-equivalent code and source diagnostics', async (t) => {
  const server = createPreviewServer()
  server.listen(0, '127.0.0.1')
  await once(server, 'listening')
  t.after(() => server.close())
  const endpoint = 'http://127.0.0.1:' + server.address().port + '/compile'
  async function preview(body) {
    const response = await fetch(endpoint, { method: 'POST', body })
    assert.equal(response.status, 200)
    return response.json()
  }

  const root = mkdtempSync(join(tmpdir(), 'type-ahk-preview-'))
  t.after(() => rmSync(root, { recursive: true, force: true }))
  const entry = join(root, 'sample.ts')
  const source = 'import { MsgBox } from "type-ahk/ahk"\nMsgBox("P3 ✓")\n'
  writeFileSync(entry, source)
  const cli = fileURLToPath(new URL('../dist/cli.js', import.meta.url))
  const run = spawnSync(process.execPath, [cli, entry], { encoding: 'utf8' })
  assert.equal(run.status, 0, run.stderr)
  assert.deepEqual(await preview(source), {
    ok: true,
    code: readFileSync(join(root, 'sample.ahk'), 'utf8').slice(1),
  })

  const failed = await preview('\nconst message: string = 42')
  assert.equal(failed.ok, false)
  assert.equal(failed.diagnostics[0].code, 'TS2322')
  assert.equal(failed.diagnostics[0].file, 'preview.ts')
  assert.equal(failed.diagnostics[0].line, 2)
  assert.equal(failed.diagnostics[0].column, 7)

  const imported = await preview('import ' + JSON.stringify(entry.replaceAll('\\', '/')))
  assert.equal(imported.ok, false)
  assert.equal(imported.diagnostics[0].code, 'TS2882')
  const reference = await preview('/// <reference path=' + JSON.stringify(entry.replaceAll('\\', '/')) + ' />')
  assert.equal(reference.ok, false)
  assert.equal(reference.diagnostics[0].code, 'TS6053')
})

test('B1–B3 project preview resolves only the supplied project and reports its paths', async (t) => {
  const server = createPreviewServer()
  server.listen(0, '127.0.0.1')
  await once(server, 'listening')
  t.after(() => server.close())
  const url = 'http://127.0.0.1:' + server.address().port
  const example = await (await fetch(url + '/examples/workspace')).json()
  async function preview(project) {
    const response = await fetch(url + '/compile', {
      method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(project),
    })
    assert.equal(response.ok, true, response.statusText)
    return response.json()
  }

  const root = mkdtempSync(join(tmpdir(), 'type-ahk-preview-project-'))
  t.after(() => rmSync(root, { recursive: true, force: true }))
  for (const [name, source] of Object.entries(example.files)) writeFileSync(join(root, name), source)
  const cli = fileURLToPath(new URL('../dist/cli.js', import.meta.url))
  const file = join(root, example.entry)
  const run = spawnSync(process.execPath, [cli, file], { encoding: 'utf8' })
  assert.equal(run.status, 0, run.stderr)
  assert.deepEqual(await preview(example), { ok: true, code: readFileSync(file.replace(/\.ts$/, '.ahk'), 'utf8').slice(1) })

  example.files['catalog.ts'] = 'const invalid: string = 42\n'
  const failed = await preview(example)
  assert.equal(failed.ok, false)
  assert.ok(failed.diagnostics.some(({ file, code, line }) => file === 'catalog.ts' && code === 'TS2322' && line === 1))

  const nested = {
    entry: 'app/main.ts',
    files: {
      'app/main.ts': 'import { write } from "../lib/write.ts"\nwrite()\n',
      'lib/write.ts': 'import { NativeEcho } from "./native.ahk"\nexport function write() { NativeEcho("in memory") }\n',
      'lib/native.d.ahk.ts': 'export declare function NativeEcho(input: string): void\n',
      'lib/native.ahk': 'NativeEcho(input) {\n}\n',
    },
  }
  const nestedOutput = await preview(nested)
  assert.equal(nestedOutput.ok, true, JSON.stringify(nestedOutput))
  assert.match(nestedOutput.code, /#Include "%A_ScriptDir%\\\.\.\\lib\\native\.ahk"/)
  delete nested.files['lib/native.ahk']
  assert.ok((await preview(nested)).diagnostics.some(({ code }) => code === 'AHK1005'))
})
