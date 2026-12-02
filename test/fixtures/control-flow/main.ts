import { FileAppend } from 'type-ahk/ahk'
import { controlFlow } from './scenario.ts'

FileAppend(controlFlow(), '*', 'UTF-8-RAW')
