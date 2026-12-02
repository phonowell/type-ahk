import { FileAppend } from 'type-ahk/ahk'
import { recordOperations } from './scenario.ts'

FileAppend(recordOperations(), '*', 'UTF-8-RAW')
