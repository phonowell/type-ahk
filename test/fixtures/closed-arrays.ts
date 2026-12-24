import { FileAppend } from 'type-ahk/ahk'

const values = [8, 3]
const alias = values
const copy = values.slice()
const length = alias.push(5, 6)
const retained = copy.push(7)
const tail = values.slice(-2)
const head = values.slice(-30, -1)
const empty = values.slice(7, 1)
const valid = tail[0] === 5 && head.length === 3 && empty.length === 0 && length === 4 && retained === 3 && values[2] === 5 && copy[2] === 7 && alias[3] === 6
FileAppend(valid ? 'ok' : 'bad', '*', 'UTF-8-RAW')
