import { FileAppend } from 'type-ahk/ahk'
import { numberSpecial } from './scenario.ts'

FileAppend(numberSpecial(), '*', 'UTF-8-RAW')
