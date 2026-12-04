import assert from 'node:assert/strict'
import { spawnSync } from 'node:child_process'

export const percentile = (sorted, fraction) => sorted[Math.ceil(sorted.length * fraction) - 1]

export function record(report, workload, metric, unit, samples) {
  assert.ok(samples.length && samples.every((sample) => Number.isFinite(sample) && sample >= 0),
    'Invalid samples for ' + workload + '/' + metric)
  const sorted = [...samples].sort((left, right) => left - right)
  report.measurements.push({
    workload, metric, unit, samples,
    p50: percentile(sorted, 0.50),
    p95: percentile(sorted, 0.95),
  })
}

export function run(command, args, options = {}) {
  const result = spawnSync(command, args, {
    encoding: 'utf8', timeout: 30_000, windowsHide: true, ...options,
  })
  assert.equal(result.status, 0, [command, ...args, result.error?.message, result.stdout, result.stderr]
    .filter(Boolean).join('\n'))
  return result.stdout.trim()
}
