import { FileAppend } from 'type-ahk/ahk'
import { sparseArrays } from './scenario.ts'

FileAppend(sparseArrays(), '*', 'UTF-8-RAW')
