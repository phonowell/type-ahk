import { FileAppend } from 'type-ahk/ahk'
import { result } from './scenario.ts'

FileAppend(result, '*', 'UTF-8-RAW')
