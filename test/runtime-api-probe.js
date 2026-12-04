import { mkdtempSync, readFileSync, rmSync, writeFileSync } from 'node:fs'
import { availableParallelism, tmpdir } from 'node:os'
import { join } from 'node:path'
import { Worker, isMainThread, parentPort, workerData } from 'node:worker_threads'
import { compile } from '../dist/index.js'

function runCases(cases) {
  const directory = mkdtempSync(join(tmpdir(), 'type-ahk-api-probe-'))
  const entry = join(directory, 'case.ts')
  try {
    return cases.map(([api, family, clause, source]) => {
      writeFileSync(entry, source + '\n')
      const result = compile({ entry })
      const failure = result.ok ? undefined : result.diagnostics[0]
      return { api, family, clause, compiled: result.ok, diagnostic: failure?.code, message: failure?.message }
    })
  } finally {
    rmSync(directory, { force: true, recursive: true })
  }
}

if (isMainThread) {
  const inputs = JSON.parse(readFileSync(new URL('./fixtures/runtime-coverage/api-probes.json', import.meta.url), 'utf8'))
  const batches = Array.from({ length: Math.min(6, availableParallelism()) }, () => [])
  inputs.forEach((input, index) => batches[index % batches.length].push(input))
  const results = (await Promise.all(batches.map(cases => new Promise((resolve, reject) => {
    const worker = new Worker(new URL(import.meta.url), { workerData: cases })
    worker.once('message', resolve)
    worker.once('error', reject)
    worker.once('exit', code => {
      if (code !== 0) reject(new Error('API probe worker exited with code ' + code))
    })
  })))).flat().sort((left, right) => left.api.localeCompare(right.api))
  const compiled = results.filter(result => result.compiled).length
  const families = Object.fromEntries([...Map.groupBy(results, result => result.family)].map(([name, family]) =>
    [name, { compiled: family.filter(result => result.compiled).length, total: family.length }]))
  console.log(JSON.stringify({ compiled, total: results.length, percentage: compiled / results.length * 100, families, results }, null, 2))
} else {
  parentPort.postMessage(runCases(workerData))
}
