import { FileAppend } from 'type-ahk/ahk'

const a = [7, 8, 9]
const alias = a
let runs = 0
const push = a.length === 3 ? 'push' : 'pop'
const method = push
const added = alias[method](++runs)
const pop = a.length === 4 ? 'pop' : 'push'
const last = a[pop](++runs)
delete a[1]
a.reverse()
const first = a.shift()
const length = alias.unshift(11)
const valid = added === 4 && last === 1 && runs === 2 && first === 9 && length === 3 &&
  a.join(':') === '11::7' && a.at(-1) === 7 && a.includes(7) && a.indexOf(11) === 0 && a.lastIndexOf(7) === 2
const table = new Map<number, number>()
table.set(3, 4)
const check = runs === 2 ? 'has' : 'delete'
const found = table[check](3)
const remove = runs === 2 ? 'delete' : 'has'
FileAppend(valid && found && table[remove](3) && table.size === 0 ? 'ok' : 'bad', '*', 'UTF-8-RAW')
