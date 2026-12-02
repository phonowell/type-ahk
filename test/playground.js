import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import { runInNewContext } from 'node:vm'

export function openPlayground() {
  const html = readFileSync(new URL('../dist/playground.html', import.meta.url), 'utf8')
  function readEmbedded(id) {
    const pattern = new RegExp('<script id="' + id + '" type="application/json">(.*?)</script>', 's')
    const match = html.match(pattern)
    assert.ok(match, 'Missing playground asset ' + id)
    return JSON.parse(match[1])
  }
  let response
  const context = { postMessage: (message) => { response = structuredClone(message) } }
  runInNewContext(readEmbedded('worker-source'), context, { timeout: 10_000 })
  let revision = 0
  return {
    example: () => readEmbedded('workspace-example'),
    compile(project) {
      context.onmessage({ data: { project, revision: ++revision } })
      assert.equal(response?.revision, revision)
      assert.equal(response.error, undefined)
      return response.result
    },
    query(project, kind, file, position) {
      const requestId = ++revision
      context.onmessage({ data: { project, revision, requestId, kind, file, position } })
      assert.equal(response?.requestId, requestId)
      assert.equal(response.error, undefined)
      return response.result
    },
  }
}
