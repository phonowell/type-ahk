import { FileAppend } from 'type-ahk/ahk'
import { globalMath } from './scenario.js'

FileAppend(globalMath(), '*', 'UTF-8-RAW')
