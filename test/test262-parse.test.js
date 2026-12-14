import assert from 'node:assert/strict'
import { mkdtempSync, rmSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import test from 'node:test'
import { verifyParseFailure } from './test262-parse.js'

test('EE2 and EE5 verify early-error source spans in strict scripts and modules', () => {
  const folder = mkdtempSync(join(tmpdir(), 'type-ahk-parse-spec-'))
  const file = String.raw`D:\corpus\test\case.js`
  const run = (source, mode) => verifyParseFailure({
    path: 'case.js', mode, negative: { type: 'SyntaxError' },
  }, file, source, folder)
  try {
    const script = run('function f(x, x) {}', 'strict')
    assert.equal(script.status, 'passed')
    assert.equal(script.diagnostic.code, 'TS2300')
    assert.equal(script.diagnostic.file, 'case.js')
    assert.equal(script.diagnostic.line, 1)
    assert.equal(run('export {};\nfunction f(x, x) {}', 'module').status, 'passed')
    assert.equal(run('function f(x, x) {}', 'raw').status, 'adaptation failure')
    assert.equal(run('unresolvedFunction()', 'strict').status, 'adaptation failure')
    const field = run('class C { field = arguments }', 'strict')
    assert.equal(field.status, 'passed')
    assert.equal(field.diagnostic.line, 1)
    const parameter = run('function f() { return import("./x.js") = 1; }', 'module')
    assert.equal(parameter.status, 'passed')
    assert.equal(parameter.diagnostic.line, 1)
  } finally {
    rmSync(folder, { recursive: true, force: true })
  }
})
