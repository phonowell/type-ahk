import { FileAppend } from 'type-ahk/ahk'
import { parameters } from './scenario.ts'

FileAppend(parameters(), '*', 'UTF-8-RAW')
