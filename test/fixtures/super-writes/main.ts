import { FileAppend } from 'type-ahk/ahk'
import { superWrites } from './scenario.ts'

FileAppend(superWrites(), '*', 'UTF-8-RAW')
