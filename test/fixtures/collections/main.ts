import { FileAppend } from 'type-ahk/ahk'
import { exercise } from './scenario.ts'

FileAppend(exercise() + '\n', '*', 'UTF-8-RAW')
