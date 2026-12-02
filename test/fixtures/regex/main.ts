import { FileAppend } from 'type-ahk/ahk'
import { regex } from './scenario.ts'

FileAppend(regex(), '*', 'UTF-8-RAW')
