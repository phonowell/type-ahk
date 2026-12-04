import { FileAppend } from 'type-ahk/ahk'
import { arraySearch } from './scenario.ts'

FileAppend(arraySearch(), '*', 'UTF-8-RAW')
