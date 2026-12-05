import { FileAppend } from 'type-ahk/ahk'
import { regexpProtocols } from './scenario.ts'

FileAppend(regexpProtocols(), '*', 'UTF-8-RAW')
