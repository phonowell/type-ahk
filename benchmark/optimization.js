import { percentile } from './report.js'

export const origin = '2436742a7dbd5dfa6a004b0a4d78a4de3c1a768d'

const workloads = ['compute', 'compute-mixed']
const stages = ['loop-ms', 'array-ms', 'map-ms']

function distribution(values) {
  const sorted = [...values].sort((a, b) => a - b)
  // Exact two-sided sign interval for the population median.
  let mass = 2 ** -values.length, tail = mass, rank = 0
  while (tail <= .025 && rank < values.length / 2) {
    mass *= (values.length - rank) / (rank + 1)
    rank++
    tail += mass
  }
  return { samples: values, p50: percentile(sorted, .5), p95: percentile(sorted, .95),
    median95: [sorted[rank], sorted[sorted.length - rank - 1]] }
}

export function score({ measurements, options: { samples, warmups }, environment }) {
  const missing = [], groups = {}, ratios = [], bytes = {}
  if (environment.originRevision !== origin) missing.push('origin')
  if (!Number.isInteger(samples) || samples < 20 || samples > 1000 || !Number.isInteger(warmups) || warmups < 2)
    missing.push('sampling')
  function read(workload, metric, unit, count) {
    const rows = measurements.filter(m => m.workload === workload && m.metric === metric)
    const values = rows[0]?.samples
    if (rows.length === 1 && rows[0].unit === unit && Array.isArray(values) && values.length === count &&
        values.every(v => Number.isFinite(v) && v > 0 && (unit !== 'bytes' || Number.isSafeInteger(v)))) return values
    missing.push(workload + '/' + metric)
  }
  for (const workload of workloads) {
    const target = workload + '-type-ahk'
    bytes[workload] = read(target, 'script-deployment', 'bytes', 1)?.[0] ?? null
    const pairs = stages.map(metric => [
      read(target + '-origin', metric, 'ms', samples), read(target, metric, 'ms', samples),
    ])
    if (pairs.flat().some(v => !v) || samples < 20 || samples > 1000) continue
    const speedups = pairs.map(([base, current]) => base.map((v, i) => v / current[i]))
    const total = (i, side) => pairs.reduce((sum, pair) => sum + pair[side][i], 0)
    const totals = speedups[0].map((_, i) => total(i, 0) / total(i, 1))
    if ([...speedups, totals].some(row => row.some(v => !Number.isFinite(v) || v <= 0))) {
      missing.push(workload + '/ratio')
      continue
    }
    ratios.push(...speedups)
    groups[workload] = { loop: distribution(speedups[0]), array: distribution(speedups[1]),
      map: distribution(speedups[2]), total: distribution(totals) }
  }
  // Center at the threshold so a round containing six exact 20x ratios
  // does not fall below the threshold through exp(log(20)) rounding.
  const six = ratios.length === 6 ? distribution(ratios[0].map((_, i) =>
    20 * Math.exp(ratios.reduce((sum, row) => sum + Math.log(row[i] / 20), 0) / 6))) : null
  return { missing, bytes, groups, six, singleRunMeetsAO11: !missing.length && six.p50 >= 20 &&
    Object.values(groups).every(g => g.total.p50 >= 20) && Object.values(bytes).every(b => b <= 100000) }
}

// Recompute from raw, ordered samples. A copied result, a different build or
// an interpreter change cannot substitute for the second run.
export function repeatScore(first, second) {
  const missing = []
  if (!first.revision || first.revision !== second.revision) missing.push('revision')
  if (!first.collectedAt || !second.collectedAt || first.collectedAt === second.collectedAt) missing.push('repeat')
  if (first.dirty !== false || second.dirty !== false) missing.push('dirty')
  for (const key of ['platform', 'arch', 'autoHotkeyBinary']) {
    if (!first.environment[key] || first.environment[key] !== second.environment[key]) missing.push(key)
  }
  for (const report of [first, second]) {
    const rotation = report.rotation
    if (!Array.isArray(rotation) || !rotation.includes('type-ahk') || !rotation.includes('type-ahk-origin') ||
        new Set(rotation).size !== rotation.length) missing.push('rotation')
  }
  const runs = [score(first), score(second)]
  for (const group of workloads) {
    if (runs[0].bytes[group] !== runs[1].bytes[group]) missing.push(group + '/size')
  }
  for (const r of runs) missing.push(...r.missing)
  // Ignore timestamps, cached summaries and row order. Compare raw timings,
  // not speedups, since independent runs can have identical ratios.
  if (!missing.length) {
    const samples = (report, workload, metric) => report.measurements.find(m =>
      m.workload === workload && m.metric === metric).samples
    const identical = workloads.every(group => ['-type-ahk', '-type-ahk-origin'].every(suffix =>
      stages.every(metric => {
        const a = samples(first, group + suffix, metric), b = samples(second, group + suffix, metric)
        return a.length === b.length && a.every((v, i) => v === b[i])
      })))
    if (identical) missing.push('duplicate samples')
  }
  return { missing, runs, meetsAO11: !missing.length && runs.every(r => r.singleRunMeetsAO11) }
}

// Compare like-for-like latency samples, keeping flagged and inconclusive
// results visible. A single run is a diagnostic, never a release decision.
export function pairedLatency(report, workload, metric, reference = 'baseline') {
  const measurements = ['', '-' + reference].map(suffix => report.measurements.filter(m =>
    m.workload === workload + suffix && m.metric === metric))
  if (measurements.some(rows => rows.length !== 1 || rows[0].unit !== 'ms' || !Array.isArray(rows[0].samples) ||
    rows[0].samples.length !== report.options.samples || rows[0].samples.length < 20 ||
    rows[0].samples.some(n => !Number.isFinite(n) || n <= 0))) return null
  const [candidate, baseline] = measurements.map(rows => rows[0].samples)
  const ratio = distribution(candidate.map((value, i) => value / baseline[i]))
  return { workload, metric, ratio, slower: ratio.p50 > 1, overBudget: ratio.p50 > 1.05,
    intervalAboveBudget: ratio.median95[0] > 1.05 }
}
