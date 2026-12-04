import assert from 'node:assert/strict'
import { spawnSync } from 'node:child_process'
import { mkdtempSync, rmSync, writeFileSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { test } from 'node:test'
import { fileURLToPath } from 'node:url'
import { compile } from '../dist/index.js'
import { installJavaScriptPackages } from './javascript-packages.js'

const cli = fileURLToPath(new URL('../dist/cli.js', import.meta.url))

test('JS1 and JS2 compile installed and local JavaScript and report incompatible runtime imports', (t) => {
  const root = mkdtempSync(join(tmpdir(), 'type-ahk-js-packages-'))
  t.after(() => rmSync(root, { recursive: true, force: true }))
  const { entry, invalid } = installJavaScriptPackages(root)
  const result = compile({ entry })
  assert.equal(result.ok, true, JSON.stringify(result))
  assert.equal(result.javaScriptPackages, true)
  assert.match(result.code, /function next\(input\)/)
  assert.match(result.code, /function local\(text\)/)
  assert.match(result.code, /"TypeScript"/)
  assert.doesNotMatch(result.code, /wrong JavaScript/)
  assert.match(result.code, /FileInstall\("type-ahk-js.dll", path\)/)
  const resultWithNode = compile({ entry: invalid })
  assert.equal(resultWithNode.ok, false)
  assert.equal(resultWithNode.diagnostics[0].file, invalid)
  assert.equal(resultWithNode.diagnostics[0].line, 2)
  assert.match(resultWithNode.diagnostics[0].message, /node:fs/)
})

test('JS4 resolves relative JavaScript, checks inferred signatures and emits the bridge only when needed', (t) => {
  const root = mkdtempSync(join(tmpdir(), 'type-ahk-js-local-'))
  t.after(() => rmSync(root, { recursive: true, force: true }))
  const entry = join(root, 'main.ts')
  writeFileSync(join(root, 'local.js'), '/** @param {number} input */\nexport const twice = input => input * 2\n')
  for (const specifier of ['./local.js', './local']) {
    writeFileSync(entry, `import { twice } from '${specifier}'\ntwice(2)\n`)
    const result = compile({ entry })
    assert.equal(result.ok, true, JSON.stringify(result))
    assert.equal(result.javaScriptPackages, true)
  }

  writeFileSync(entry, 'import { twice } from "./local.js"\ntwice("2")\n')
  const invalid = compile({ entry })
  assert.equal(invalid.ok, false)
  assert.equal(invalid.diagnostics[0].code, 'TS2345')
  assert.equal(invalid.diagnostics[0].file, entry)

  writeFileSync(join(root, 'local.ts'), 'export const twice = (input: number) => input + input\n')
  writeFileSync(entry, 'import { twice } from "./local.js"\ntwice(2)\n')
  const ts = compile({ entry })
  assert.equal(ts.ok, true, JSON.stringify(ts))
  assert.equal(ts.javaScriptPackages, undefined)
  assert.doesNotMatch(ts.code, /ts_runtime_callJavaScript/)
  assert.doesNotMatch(spawnSync(process.execPath, [cli, '--help'], { encoding: 'utf8' }).stdout, /--js-packages/)
})
