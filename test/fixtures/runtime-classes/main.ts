import { FileAppend } from 'type-ahk/ahk'
import { runtimeClasses } from './scenario.ts'

await Promise.resolve()
FileAppend(runtimeClasses(), '*', 'UTF-8-RAW')
