import { FileAppend } from 'type-ahk/ahk'
import { result } from './scenario.ts'

FileAppend(await Promise.resolve(result), '*', 'UTF-8-RAW')
