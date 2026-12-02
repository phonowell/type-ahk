import { FileAppend } from 'type-ahk/ahk'
import { iterablePatterns } from './scenario.ts'

FileAppend(iterablePatterns(), '*', 'UTF-8-RAW')
