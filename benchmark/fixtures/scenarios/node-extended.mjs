import { spawnSync } from 'node:child_process'
import { closeSync, openSync, readdirSync, readFileSync, readSync, statSync, writeFileSync } from 'node:fs'
import { join, relative } from 'node:path'
import { fileURLToPath } from 'node:url'

const [scenario, , hold] = process.argv.slice(2)
const sample = fileURLToPath(new URL('./sample/', import.meta.url))

function inputs() {
  return readFileSync(join(sample, 'input.txt'), 'utf8').split('\n')
}

let output
switch (scenario) {
  case 'directory-scan': {
    const root = join(sample, 'tree')
    const rows = []
    for (const entry of readdirSync(root, { recursive: true, withFileTypes: true })) {
      if (!entry.isFile() || !entry.name.endsWith('.txt')) continue
      const path = join(entry.parentPath, entry.name)
      rows.push(relative(root, path).replaceAll('\\', '/') + '\t' + statSync(path).size)
    }
    output = rows.sort().join('\n')
    break
  }
  case 'child-process': {
    const rows = []
    for (const args of inputs()) {
      const result = spawnSync(process.env.ComSpec ?? 'cmd.exe', ['/d', '/q', '/c', 'child.cmd ' + args + ' > child.out'], {
        cwd: sample, windowsHide: true, timeout: 2000,
      })
      if (result.error) throw result.error
      if (result.status === null) throw new Error('Child failed with ' + result.signal)
      rows.push(readFileSync(join(sample, 'child.out'), 'utf8').trim() + '\t' + result.status)
    }
    output = rows.join('\n')
    break
  }
  case 'binary-stream': {
    const file = openSync(join(sample, 'stream.bin'), 'r')
    let count = 0
    let sum = 0
    let high = 0
    try {
      let length
      do {
        const block = Buffer.alloc(4096)
        length = readSync(file, block, 0, block.length, null)
        for (let index = 0; index < length; index++) {
          const byte = block[index]
          sum += byte
          if (byte >= 128) high++
        }
        count += length
      } while (length !== 0)
    } finally {
      closeSync(file)
    }
    output = [count, sum, high].join(',')
    break
  }
  case 'http-loopback': {
    const endpoint = readFileSync(join(sample, 'endpoint.txt'), 'utf8')
    const rows = []
    for (const id of inputs()) {
      const response = await fetch(endpoint + '/' + id, { signal: AbortSignal.timeout(2000) })
      if (response.status !== 200) throw new Error('Unexpected HTTP status ' + response.status)
      rows.push(await response.text())
    }
    output = rows.join('\n')
    break
  }
  default:
    throw new Error('Unknown scenario ' + scenario)
}

writeFileSync(join(sample, 'result.txt'), output)
if (hold) {
  console.log('ready')
  process.stdin.resume()
}
