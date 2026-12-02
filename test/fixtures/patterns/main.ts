import { FileAppend } from 'type-ahk/ahk'
import { patterns } from './scenario.ts'

FileAppend(patterns(), '*', 'UTF-8-RAW')
