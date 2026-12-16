import { readFileSync } from 'node:fs'
import { revision } from './test262-scope.js'

const files = process.argv.slice(2)
if (!files.length) throw new Error('Usage: node test/test262-report.js <shard reports…>')
const reports = files.map(file => JSON.parse(readFileSync(file, 'utf8')))
const total = reports[0].casesInCorpus
const paths = new Set()
const shards = new Set()
const counts = {}
let applicable = 0
let passed = 0
const failures = []

for (const report of reports) {
  const [shard, count] = report.shard.split('/').map(Number)
  if (report.revision !== revision || report.filter || report.parseOnly || report.passed === null || report.casesInCorpus !== total ||
      count !== reports.length || !Number.isInteger(shard) || shard < 1 || shard > count || shards.has(shard)) {
    throw new Error('Reports must cover each shard of the same complete Windows execution.')
  }
  shards.add(shard)
  for (const row of report.results) {
    const { path, scope, status } = row
    if (!status || paths.has(path)) throw new Error('Missing outcome or duplicate case: ' + path)
    paths.add(path)
    counts[status] = (counts[status] ?? 0) + 1
    if (scope === 'included' || scope === 'review') {
      applicable++
      if (status === 'passed') passed++
      if (status !== 'passed') {
        const detail = (row.stderr || row.stdout || row.reason || row.diagnostic?.message || '')
          .replaceAll('\r\n', '\n').split('\n').slice(0, 2).join(' ').trim().slice(0, 500)
        failures.push({ path, status, message: detail })
      }
    }
  }
}
if (paths.size !== total || !applicable) throw new Error('Incomplete Test262 corpus')
failures.sort((left, right) => left.path < right.path ? -1 : left.path > right.path ? 1 : 0)
console.log(JSON.stringify({
  revision, files: paths.size, applicable, passed, percentage: 100 * passed / applicable, counts, failures,
}, null, 2))
