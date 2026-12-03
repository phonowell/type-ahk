import { mkdtempSync, readdirSync, readFileSync, rmSync, writeFileSync } from 'node:fs'
import { availableParallelism, tmpdir } from 'node:os'
import { join, relative, resolve } from 'node:path'
import { Worker, isMainThread, parentPort, workerData } from 'node:worker_threads'
import { compile } from '../dist/index.js'

const requiresNonStrict = /^\s*\/\/\s*@(alwaysStrict|strict\w*|noImplicitAny|noImplicitThis|useUnknownInCatchVariables):[ \t]*false[ \t]*\r?$/mi
const harnessFiles = /^\s*\/\/\s*@(filename|link):/mi

function runFiles(root, files) {
  const directory = mkdtempSync(join(tmpdir(), 'type-ahk-conformance-'))
  const entry = join(directory, 'case.ts')
  try {
    return files.map((file) => {
      const path = relative(root, file).replaceAll('\\', '/')
      if (!path.endsWith('.ts') || path.endsWith('.d.ts')) return { path, status: 'other file format' }
      const source = readFileSync(file, 'utf8')
      if (requiresNonStrict.test(source)) return { path, status: 'non-strict directive' }
      if (harnessFiles.test(source)) return { path, status: 'virtual project' }
      writeFileSync(entry, source)
      try {
        const result = compile({ entry })
        if (result.ok) return { path, status: 'passed' }
        const typeScript = result.diagnostics.every(({ code }) => /^TS\d+$/.test(code))
        return {
          path,
          status: typeScript ? 'TypeScript diagnostic' : 'compiler rejection',
          diagnostics: result.diagnostics.map(({ code, line, column, message }) => ({ code, line, column, message })),
        }
      } catch (error) {
        return { path, status: 'compiler exception', message: String(error) }
      }
    })
  } finally {
    rmSync(directory, { recursive: true, force: true })
  }
}

function runWorker(root, files) {
  return new Promise((resolve, reject) => {
    const worker = new Worker(new URL(import.meta.url), { workerData: { root, files } })
    worker.once('message', resolve)
    worker.once('error', reject)
    worker.once('exit', (code) => {
      if (code !== 0) reject(new Error('Conformance worker exited with code ' + code))
    })
  })
}

const eligible = new Set(['passed', 'compiler rejection', 'compiler exception'])

function summarize(results) {
  let passed = 0
  let attempted = 0
  const counts = {}
  for (const { status } of results) {
    counts[status] = (counts[status] ?? 0) + 1
    if (eligible.has(status)) attempted++
    if (status === 'passed') passed++
  }
  return { files: results.length, passed, attempted, percentage: attempted ? passed / attempted * 100 : null, counts }
}

async function main() {
  const [path, concurrency = String(Math.min(6, availableParallelism()))] = process.argv.slice(2)
  if (!path || !/^[1-9]\d*$/.test(concurrency)) {
    throw new Error('Usage: node test/syntax-conformance.js <TypeScript tests/cases/conformance directory> [workers]')
  }
  const root = resolve(path)
  const files = readdirSync(root, { recursive: true, withFileTypes: true }).filter((entry) => entry.isFile())
    .map((entry) => join(entry.parentPath, entry.name)).sort()
  if (!files.length) throw new Error('The conformance directory is empty.')
  const batches = Array.from({ length: Math.min(Number(concurrency), files.length) }, () => [])
  files.forEach((file, index) => batches[index % batches.length].push(file))
  const results = (await Promise.all(batches.map((batch) => runWorker(root, batch)))).flat()
    .sort((left, right) => left.path < right.path ? -1 : left.path > right.path ? 1 : 0)
  const groups = Map.groupBy(results, ({ path }) => path.includes('/') ? path.split('/')[0] : '(root)')
  const byDirectory = Object.fromEntries([...groups].map(([directory, cases]) => [directory, summarize(cases)]))
  console.log(JSON.stringify({ ...summarize(results), byDirectory, results }, null, 2))
}

if (isMainThread) await main()
else parentPort.postMessage(runFiles(workerData.root, workerData.files))
