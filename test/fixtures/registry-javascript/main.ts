import { FileAppend } from 'type-ahk/ahk'
import { hashAndEscape } from './scenario.js'

FileAppend(hashAndEscape(), '*', 'UTF-8-RAW')
