import { FileAppend } from 'type-ahk/ahk'
import { typedArrayElements } from './scenario.js'

FileAppend(typedArrayElements(), '*', 'UTF-8-RAW')
