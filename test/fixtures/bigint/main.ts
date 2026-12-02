import { FileAppend } from 'type-ahk/ahk'
import { bigIntegers } from './scenario.ts'

FileAppend(bigIntegers(), '*', 'UTF-8-RAW')
