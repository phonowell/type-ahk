import { FileAppend } from 'type-ahk/ahk'
import describe from './scenario.ts'
import ready from './expression.ts'

FileAppend(describe() + '/' + ready, '*', 'UTF-8-RAW')
