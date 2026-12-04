import { FileAppend } from 'type-ahk/ahk'
import { runtimeData } from './scenario.js'

FileAppend(runtimeData(), '*', 'UTF-8-RAW')
