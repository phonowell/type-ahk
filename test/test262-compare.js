import { existsSync, readFileSync, readdirSync, statSync } from 'node:fs'
import { join } from 'node:path'

function message(row) {
  if (row.message) return row.message
  return (row.stderr || row.stdout || row.reason || row.diagnostic?.message || '')
    .replaceAll('\r\n', '\n').split('\n').slice(0, 2).join(' ').trim().slice(0, 500)
}

function load(path) {
  const files = statSync(path).isDirectory()
    ? readdirSync(path, { recursive: true }).filter(name => name.endsWith('test262-result.json') || name.endsWith('test262-summary.json'))
      .map(name => join(path, String(name)))
    : [path]
  if (!files.length) throw new Error('No Test262 summaries found in ' + path)
  const reports = files.map(file => JSON.parse(readFileSync(file, 'utf8')))
  if (reports.length === 1 && !reports[0].results) {
    const report = reports[0]
    if (!Array.isArray(report.failures))
      throw new Error('The summary has no failure list; pass shard result files or regenerate it with the current report step.')
    return {
      passed: report.passed, applicable: report.applicable,
      counts: report.counts ?? {},
      failures: new Map((report.failures ?? []).map(row => [row.path, { status: row.status, message: message(row) }])),
    }
  }
  const failures = new Map()
  let passed = 0
  let applicable = 0
  const counts = {}
  for (const report of reports) {
    for (const row of report.results ?? []) {
      counts[row.status] = (counts[row.status] ?? 0) + 1
      if (row.scope === 'included' || row.scope === 'review') {
        applicable++
        if (row.status === 'passed') passed++
        else failures.set(row.path, { status: row.status, message: message(row) })
      }
    }
  }
  return { passed, applicable, counts, failures }
}

const [beforePath, afterPath] = process.argv.slice(2)
if (!beforePath || !afterPath) throw new Error('Usage: node test/test262-compare.js <previous report or directory> <current report or directory>')
const before = load(beforePath)
const after = load(afterPath)
const fixed = [...before.failures.keys()].filter(path => !after.failures.has(path)).sort()
const regressed = [...after.failures.keys()].filter(path => !before.failures.has(path)).sort()
const areas = new Map()
for (const path of fixed) {
  const area = path.split('/').slice(0, 2).join('/')
  areas.set(area, (areas.get(area) ?? 0) + 1)
}
const percent = (report) => (100 * report.passed / report.applicable).toFixed(2)
console.log(`previous: ${before.passed}/${before.applicable} (${percent(before)}%)`)
console.log(`current:  ${after.passed}/${after.applicable} (${percent(after)}%)`)
console.log(`delta:    ${after.passed - before.passed >= 0 ? '+' : ''}${after.passed - before.passed}`)
console.log(`fixed:    ${fixed.length}`)
for (const [area, count] of [...areas].sort((left, right) => right[1] - left[1] || left[0].localeCompare(right[0]))) {
  console.log(`  ${String(count).padStart(4)} ${area}`)
}
console.log(`regressed: ${regressed.length}`)
for (const path of regressed) {
  const row = after.failures.get(path)
  console.log(`  ${path} [${row.status}] ${row.message}`)
}
if (process.argv.includes('--fixed')) {
  console.log('fixed paths:')
  for (const path of fixed) console.log('  ' + path)
}
