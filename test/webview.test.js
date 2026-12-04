import assert from 'node:assert/strict'
import { mkdirSync, mkdtempSync, rmSync, writeFileSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { test } from 'node:test'
import { compile } from '../dist/index.js'

test('WV1 packages a WebView page only when called and locates bad paths', (t) => {
  const root = mkdtempSync(join(tmpdir(), 'type-ahk-webview-test-'))
  t.after(() => rmSync(root, { recursive: true, force: true }))
  const entry = join(root, 'main.ts')
  const ui = join(root, 'ui')
  mkdirSync(ui)
  writeFileSync(join(ui, 'index.html'), '<meta charset="utf-8">中文')
  writeFileSync(join(ui, 'style.css'), 'body { color: red }')
  writeFileSync(join(ui, '.hidden.html'), '<meta charset="utf-8">Hidden')
  writeFileSync(entry, 'import { openWebView as open } from "type-ahk/ahk"\nopen("./ui/index.html")\n')
  const compiled = compile({ entry })
  assert.equal(compiled.ok, true, JSON.stringify(compiled))
  assert.match(compiled.code, /ts_runtime_openWebView\(1\.0\)/)
  assert.match(compiled.code, /"type-ahk-webview\.js"/)
  assert.match(compiled.code, /"style\.css"/)
  assert.ok(compiled.code.includes(Buffer.from('<meta charset="utf-8">中文').toString('base64')))
  assert.equal(compiled.javaScriptPackages, undefined)

  writeFileSync(entry, 'import { openWebView } from "type-ahk/ahk"\n')
  const unused = compile({ entry })
  assert.equal(unused.ok, true, JSON.stringify(unused))
  assert.doesNotMatch(unused.code, /WebView2Loader/)

  for (const [call, diagnostic] of [
    ['openWebView("./ui/absent.html")', /Could not package WebView page/],
    ['openWebView("./ui/.hidden.html")', /entry must be a regular, non-hidden file/],
    ['const path = "./ui/index.html"\nopenWebView(path)', /literal relative \.html path/],
  ]) {
    writeFileSync(entry, 'import { openWebView } from "type-ahk/ahk"\n' + call)
    const failure = compile({ entry })
    assert.equal(failure.ok, false)
    assert.equal(failure.diagnostics[0].line, call.startsWith('const') ? 3 : 2)
    assert.match(failure.diagnostics[0].message, diagnostic)
  }
})
