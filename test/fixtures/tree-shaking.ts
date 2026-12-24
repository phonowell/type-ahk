import { FileAppend } from 'type-ahk/ahk'

const table = new Map<string | number, number>()
const other = table
table.set('1', 8)
other.set(1, 12)
table.set(-0, 17)
table.set(0, 19)
const same = table.size === 3 && table.get(0) === 19
const keys = table.get('1') === 8 && other.get(1) === 12
const removed = other.delete('1') && !table.delete('1') && table.get('1') === undefined
table.clear()
const values = [1, 3, 7, 11]
const alias = values
const mapped = alias.map((x, i, a) => {
  if (i === 0) {
    a[1] = 5
    delete a[2]
    a.push(99)
  }
  return x + 1
})
const sum = mapped.reduce((s, n) => s + n, 0)
const valid = same && keys && removed && sum === 20 && values.length === 5 && mapped.length === 4
FileAppend(valid ? 'ok' : 'bad', '*', 'UTF-8-RAW')
