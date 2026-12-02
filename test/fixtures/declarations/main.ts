import { FileAppend } from 'type-ahk/ahk'
import describe from './scenario.ts'
import ready from './expression.ts'
import { current, initial } from './reexport.ts'

FileAppend(describe() + '/' + ready + '/' + initial + '/' + current, '*', 'UTF-8-RAW')
