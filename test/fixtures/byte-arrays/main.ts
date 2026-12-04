import { FileAppend } from 'type-ahk/ahk'
import { byteArrays } from './scenario.ts'

FileAppend(byteArrays(), '*', 'UTF-8-RAW')
