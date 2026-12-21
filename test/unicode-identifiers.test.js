import assert from 'node:assert/strict'
import { writeFileSync } from 'node:fs'
import test from 'node:test'
import { compile } from '../dist/index.js'
import { workspace } from './workspace-fixture.js'

test('new Unicode names bind before type checking without changing spans or strings', t => {
  const entry = workspace(t) + '/unicode.ts'
  const check = source => {
    writeFileSync(entry, source)
    return compile({ entry })
  }
  const declarations = 'const ࢏ = 1, ౜ = "࢏", $ = true;\n'
  const valid = check(declarations + String.raw`const n: number = \u088f; const s: string = ౜; const b: boolean = $;`)
  assert.ok(valid.ok, JSON.stringify(valid.diagnostics))
  assert.match(valid.code, /"࢏"/)
  const invalid = check(declarations + 'const n: string = ࢏;')
  assert.equal(invalid.diagnostics[0].code, 'TS2322')
  assert.equal(invalid.diagnostics[0].line, 2)
  assert.equal(invalid.diagnostics[0].column, 7)
  assert.equal(check(declarations + 'const 😀 = 2').ok, false)
})
