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

for (const report of reports) {
  const [shard, count] = report.shard.split('/').map(Number)
  if (report.revision !== revision || report.filter || report.parseOnly || report.passed === null || report.casesInCorpus !== total ||
      count !== reports.length || !Number.isInteger(shard) || shard < 1 || shard > count || shards.has(shard)) {
    throw new Error('Reports must cover each shard of the same complete Windows execution.')
  }
  shards.add(shard)
  for (const { path, scope, status } of report.results) {
    if (!status || paths.has(path)) throw new Error('Missing outcome or duplicate case: ' + path)
    paths.add(path)
    counts[status] = (counts[status] ?? 0) + 1
    if (scope === 'included' || scope === 'review') {
      applicable++
      if (status === 'passed') passed++
    }
  }
}
if (paths.size !== total || !applicable) throw new Error('Incomplete Test262 corpus')
console.log(JSON.stringify({ revision, files: paths.size, applicable, passed, percentage: 100 * passed / applicable, counts }, null, 2))
