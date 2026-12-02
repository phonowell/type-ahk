import { FileAppend } from 'type-ahk/ahk'
import { disposal } from './scenario.ts'

FileAppend(disposal(), '*', 'UTF-8-RAW')
