import { FileAppend } from 'type-ahk/ahk'
import { unicodeRegex } from './scenario.ts'

FileAppend(unicodeRegex(), '*', 'UTF-8-RAW')
