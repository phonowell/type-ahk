import { FileAppend } from 'type-ahk/ahk'
import { regexpBackreferences } from './scenario.js'

FileAppend(regexpBackreferences(), '*')
