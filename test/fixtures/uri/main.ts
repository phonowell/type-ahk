import { FileAppend } from 'type-ahk/ahk'
import { uriOperations } from './scenario.js'

FileAppend(uriOperations(), '*', 'UTF-8-RAW')
