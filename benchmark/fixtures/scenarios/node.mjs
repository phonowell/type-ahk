import { mkdirSync, readFileSync, renameSync, writeFileSync } from 'node:fs'
import { join } from 'node:path'
import { setTimeout } from 'node:timers/promises'

const [scenario, , hold] = process.argv.slice(2)
const sample = new URL('./sample/', import.meta.url)
const input = readFileSync(new URL('input.txt', sample), 'utf8')

switch (scenario) {
  case 'file-archive': {
    const names = input.split('\n')
    for (const bucket of ['text', 'data']) {
      mkdirSync(new URL('archive/' + bucket, sample), { recursive: true })
    }
    for (const name of names) {
      const bucket = name.endsWith('.txt') ? 'text' : 'data'
      renameSync(new URL(join('inbox', name).replaceAll('\\', '/'), sample),
        new URL('archive/' + bucket + '/' + name, sample))
    }
    finish(String(names.length))
    break
  }
  case 'unicode-log': {
    const counts = new Map()
    let rejected = 0
    for (const line of input.split('\n')) {
      const fields = line.split('\t')
      const level = fields[0].trim().toUpperCase()
      if (fields.length !== 3 || (level !== 'INFO' && level !== 'WARN' && level !== 'ERROR')) {
        rejected++
        continue
      }
      const key = level + '\t' + fields[1].trim()
      counts.set(key, (counts.get(key) ?? 0) + 1)
    }
    finish(['rejected\t' + rejected, ...[...counts].map(([key, count]) => key + '\t' + count)].join('\n'))
    break
  }
  case 'timer-burst': {
    const delays = input.split('\n').map(Number)
    const hits = new Uint8Array(delays.length)
    const started = performance.now()
    await Promise.all(delays.map(async (delay, index) => {
      await setTimeout(delay)
      hits[index]++
    }))
    console.log('dispatch', (performance.now() - started).toFixed(9))
    finish(hits.join(','))
    break
  }
  default:
    throw new Error('Unknown scenario ' + scenario)
}

function finish(output) {
  writeFileSync(new URL('result.txt', sample), output)
  if (hold) {
    console.log('ready')
    process.stdin.resume()
  }
}
