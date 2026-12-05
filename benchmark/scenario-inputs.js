export const scenarios = [
  { name: 'file-archive', sizes: [12, 96, 384] },
  { name: 'unicode-log', sizes: [100, 2000, 12000] },
  { name: 'clipboard-format', sizes: [8, 64, 512], clipboard: true },
  { name: 'timer-burst', sizes: [8, 32, 128], timer: true },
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
    default:
      throw new Error('Unknown scenario ' + name)
  }
}
