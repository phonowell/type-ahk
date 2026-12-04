import { FileAppend } from 'type-ahk/ahk'
import { recordIntegrity } from './scenario.js'

FileAppend(recordIntegrity(), '*', 'UTF-8-RAW')
