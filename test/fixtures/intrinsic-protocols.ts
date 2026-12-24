import { FileAppend } from 'type-ahk/ahk'

function take(values: number[]) {
  return values['pop']()
}
const values = [4, 6, 9]
const last = take(values)
const copy = values.map(x => x + 2)
const text = String(copy)
const joined = ' a : b '.trim().split(':').join('|')
let sum = 0
for (const item of copy) sum += item
const ok = last === 9 && values.length === 2 && text === '6,8' && joined === 'a | b' && sum === 14
FileAppend(ok ? 'ok' : 'bad', '*', 'UTF-8-RAW')
