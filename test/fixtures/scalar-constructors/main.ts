import { FileAppend } from 'type-ahk/ahk'
import { scalarConstructors } from './scenario.js'

FileAppend(scalarConstructors(), '*', 'UTF-8-RAW')
