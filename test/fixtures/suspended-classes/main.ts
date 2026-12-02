import { FileAppend } from 'type-ahk/ahk'
import { suspendedClasses } from './scenario.ts'

FileAppend(await suspendedClasses(), '*', 'UTF-8-RAW')
