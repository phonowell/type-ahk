import { FileAppend } from 'type-ahk/ahk'
import { exercise, exerciseRecords } from './scenario.ts'

FileAppend(exercise() + '\n' + exerciseRecords() + '\n', '*', 'UTF-8-RAW')
