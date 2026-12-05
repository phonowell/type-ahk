import { FileAppend } from 'type-ahk/ahk'
import { construction } from './scenario.js'

FileAppend(construction(), '*', 'UTF-8-RAW')
