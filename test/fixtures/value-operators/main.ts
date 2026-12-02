import { FileAppend } from 'type-ahk/ahk'
import { valueOperators } from './scenario.ts'

FileAppend(valueOperators(true) + '\n' + valueOperators(false), '*', 'UTF-8-RAW')
