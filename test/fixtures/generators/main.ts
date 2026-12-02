import { FileAppend } from 'type-ahk/ahk'
import { generators } from './scenario.ts'

FileAppend(generators(), '*', 'UTF-8-RAW')
