import { FileAppend } from 'type-ahk/ahk'
import { arraySearch } from './scenario.ts'

FileAppend(arraySearch(), '*', 'UTF-8-RAW')

const embedded = ['A', 'A\0B', 'a\0C', 'A\0C']
if (embedded.indexOf('A\0C') !== 3 || embedded.includes('A\0D')) throw Error('string search')
