import { FileAppend } from 'type-ahk/ahk'

const values: (number | string)[] = [1, 2]
const missing = values[-1] === undefined
const past = values[8] === undefined
values[4] = 'end'
values[-1] = 'negative'
values[1.5] = 'fraction'
FileAppend([missing, past, values.length, 3 in values, values[4], values[-1], values[1.5]].join('|'), '*')
