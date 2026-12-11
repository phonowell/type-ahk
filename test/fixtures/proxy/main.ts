import { FileAppend } from 'type-ahk/ahk'
import { proxyOperations } from './scenario.js'

FileAppend(proxyOperations(), '*', 'UTF-8-RAW')
