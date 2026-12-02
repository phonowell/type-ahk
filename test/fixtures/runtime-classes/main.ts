import { FileAppend } from 'type-ahk/ahk'
import { runtimeClasses } from './scenario.ts'

FileAppend(runtimeClasses(), '*', 'UTF-8-RAW')
