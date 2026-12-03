import { FileAppend } from 'type-ahk/ahk'
import { dateOperations, stringOperations, unicodeCaseOperations, valueOperators } from './scenario.ts'

FileAppend(valueOperators(true) + '\n' + valueOperators(false), '*', 'UTF-8-RAW')
FileAppend('\n' + stringOperations(true) + '\n' + stringOperations(false), '*', 'UTF-8-RAW')
FileAppend('\n' + dateOperations(), '*', 'UTF-8-RAW')
FileAppend('\n' + unicodeCaseOperations(), '*', 'UTF-8-RAW')
