import { fileURLToPath } from 'node:url'
import assert from 'node:assert/strict'
import { compile } from '../dist/index.js'

export const fixtures = fileURLToPath(new URL('./fixtures/', import.meta.url))

export function assertCode(entry) {
  const result = compile({ entry })
  assert.equal(result.ok, true, JSON.stringify(result))
  return result.code
}
