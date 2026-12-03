import { FileAppend } from 'type-ahk/ahk'
import { stringOperations, valueOperators } from './scenario.ts'

FileAppend(valueOperators(true) + '\n' + valueOperators(false), '*', 'UTF-8-RAW')
FileAppend('\n' + stringOperations(true) + '\n' + stringOperations(false), '*', 'UTF-8-RAW')
