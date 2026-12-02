import { FileAppend } from 'type-ahk/ahk'
import { result } from './scenario.ts'

FileAppend(await result(), '*', 'UTF-8-RAW')
