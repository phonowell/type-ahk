import { FileAppend } from 'type-ahk/ahk'
import { iteration } from './scenario.ts'

FileAppend(iteration(), '*', 'UTF-8-RAW')
