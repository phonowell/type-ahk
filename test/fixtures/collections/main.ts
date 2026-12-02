import { FileAppend } from 'type-ahk/ahk'
import { exercise, exerciseLoops, exerciseRecords } from './scenario.ts'

FileAppend(exercise() + '\n' + exerciseRecords() + '\n' + exerciseLoops(), '*', 'UTF-8-RAW')
