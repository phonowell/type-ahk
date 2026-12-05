const nodeBenchmarks = 'https://github.com/nodejs/node/tree/60553651579ec33ca1aef9e1eedab2c3855f1f7e/benchmark/'
const autoHotkeyUX = 'https://github.com/AutoHotkey/AutoHotkeyUX/blob/579ef139678ab5f2eb4a84d0bbf7b5b7d851f384/'

export const scenarios = [
  { name: 'file-archive', sizes: [12, 96, 384] },
  { name: 'unicode-log', sizes: [100, 2000, 12000] },
  { name: 'clipboard-format', sizes: [8, 64, 512], clipboard: true },
  { name: 'timer-burst', sizes: [8, 32, 128], timer: true },
  { name: 'directory-scan', sizes: [32, 256, 1024], native: true, upstream: nodeBenchmarks + 'fs' },
  { name: 'child-process', sizes: [2, 8, 24], upstream: nodeBenchmarks + 'child_process' },
  { name: 'binary-stream', sizes: [4096, 32768, 131072], native: true, upstream: nodeBenchmarks + 'fs' },
  { name: 'http-loopback', sizes: [8, 32, 96], native: true, http: true, upstream: nodeBenchmarks + 'http' },
  { name: 'window-activation', sizes: [2, 8, 24], native: true, desktop: true, timer: true, upstream: autoHotkeyUX + 'WindowSpy.ahk' },
  { name: 'gui-events', sizes: [4, 16, 64], native: true, desktop: true, timer: true, upstream: autoHotkeyUX + 'ui-dash.ahk' },
]

export const measuredSeeds = [17, 29, 43, 61, 73, 89, 103, 137]
export const validationSeed = 271

function random(seed) {
  return (length) => {
    seed = (Math.imul(seed, 1664525) + 1013904223) >>> 0
    return (seed >>> 8) % length
  }
}

export function scenarioInput(name, size, seed) {
  const next = random(seed)
  const rows = Array.from({ length: size })
  switch (name) {
    case 'file-archive': {
      const files = rows.map((_, index) => {
        const text = next(2) === 0
        const name = ['会議', '日常', 'café'][next(3)] + '-' + index + (text ? '.txt' : '.bin')
        const data = text ? Buffer.from('归档 ' + seed + ' ' + index + '\n') :
          Buffer.from(Array.from({ length: 64 + next(256) }, () => next(256)))
        return { name, data, bucket: text ? 'text' : 'data' }
      })
      return { files, input: files.map(({ name }) => name).join('\n'), output: String(size) }
    }
    case 'unicode-log': {
      const totals = new Map()
      let rejected = 0
      const lines = rows.map((_, index) => {
        if (next(13) === 0) {
          rejected++
          return index % 2 ? 'malformed row' : ' trace \t未知\t等级'
        }
        const level = ['INFO', 'WARN', 'ERROR'][next(3)]
        const category = ['同步', 'München', '東京📁', 'café', 'cafe\u0301', 'печать'][next(6)]
        const key = level + '\t' + category
        totals.set(key, (totals.get(key) ?? 0) + 1)
        return ' ' + level.toLowerCase() + '\t' + category + ' \t' +
          ['文件更新 🌍', 'notificación', '完了', 'обновлено'][next(4)] + ' #' + index
      })
      const output = ['rejected\t' + rejected, ...Array.from(totals, ([key, count]) => key + '\t' + count)]
      return { input: lines.join(seed % 3 === 0 ? '\r\n' : '\n'), output: output.join('\n') }
    }
    case 'clipboard-format': {
      const output = []
      const lines = rows.map((_, index) => {
        if (index % 9 === 8) return 'skip this line'
        const values = [
          ['待办', '進行中', 'hecho'][next(3)],
          'Item ' + index,
          ['归档 📁', 'café', '送信済み', ''][next(4)],
        ]
        output.push(values.join(' | '))
        return ' ' + values.join(' \t ') + ' '
      })
      return { input: lines.join('\r\n'), output: output.join('\r\n') }
    }
    case 'timer-burst':
      return { input: rows.map(() => String(1 + next(7))).join('\n'), output: rows.map(() => '1').join(',') }
    case 'directory-scan': {
      const files = rows.map((_, index) => {
        const name = `level-${index % 7}/区域-${next(5)}/file-${index}.${next(4) ? 'txt' : 'bin'}`
        return { name, bytes: Buffer.alloc(next(128), index % 256) }
      })
      const output = files.filter(({ name }) => name.endsWith('.txt')).map(({ name, bytes }) =>
        name + '\t' + bytes.length).sort().join('\n')
      return { input: '', extraFiles: files.map(({ name, bytes }) => ({ name: 'tree/' + name, bytes })), output }
    }
    case 'child-process': {
      const tokens = rows.map((_, index) => `${index}-${next(10000)}`)
      const input = tokens.map((token) => token + ' ' + next(8)).join('\n')
      const output = input.split('\n').map((row) => {
        const [token, code] = row.split(' ')
        return 'child-' + token + '\t' + code
      }).join('\n')
      return {
        input, output,
        extraFiles: [{ name: 'child.cmd', bytes: '@echo off\r\necho child-%1\r\nexit /b %2\r\n' }],
      }
    }
    case 'binary-stream': {
      const bytes = Buffer.from(rows.map((_, index) => (next(256) + index) % 256))
      let sum = 0
      let high = 0
      for (const byte of bytes) {
        sum += byte
        if (byte >= 128) high++
      }
      return { input: '', extraFiles: [{ name: 'stream.bin', bytes }], output: [size, sum, high].join(',') }
    }
    case 'http-loopback': {
      const ids = rows.map((_, index) => index + '-' + next(10000))
      return { input: ids.join('\n'), output: ids.map((id) => 'ack-' + id).join('\n') }
    }
    case 'window-activation': {
      const titles = ['type-ahk benchmark A', 'type-ahk benchmark B']
      const ids = rows.map((_, index) => (index + seed) % 2)
      return { input: ids.map((index) => titles[index]).join('\n'), output: ids.map((index) => titles[index]).join('\n') }
    }
    case 'gui-events': {
      const actions = rows.map(() => next(2) ? 'plus' : 'minus')
      let value = 0
      return {
        input: actions.join('\n'),
        output: actions.map((action) => String(value += action === 'plus' ? 1 : -1)).join('\n'),
      }
    }
    default:
      throw new Error('Unknown scenario ' + name)
  }
}
