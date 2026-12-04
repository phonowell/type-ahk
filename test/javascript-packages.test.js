import assert from 'node:assert/strict'
import { mkdtempSync, rmSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { test } from 'node:test'
import { compile } from '../dist/index.js'
import { installJavaScriptPackages } from './javascript-packages.js'

test('JS1 and JS2 compile installed JavaScript packages and report incompatible runtime imports', (t) => {
  const root = mkdtempSync(join(tmpdir(), 'type-ahk-js-packages-'))
  t.after(() => rmSync(root, { recursive: true, force: true }))
  const { entry, invalid } = installJavaScriptPackages(root)
  assert.equal(compile({ entry }).ok, false)
  const result = compile({ entry, jsPackages: true })
  assert.equal(result.ok, true, JSON.stringify(result))
  assert.equal(result.javaScriptPackages, true)
  assert.match(result.code, /function next\(input\)/)
  assert.match(result.code, /FileInstall\("type-ahk-js.dll", path\)/)
  const resultWithNode = compile({ entry: invalid, jsPackages: true })
  assert.equal(resultWithNode.ok, false)
  assert.equal(resultWithNode.diagnostics[0].file, invalid)
  assert.equal(resultWithNode.diagnostics[0].line, 2)
  assert.match(resultWithNode.diagnostics[0].message, /node:fs/)
})
