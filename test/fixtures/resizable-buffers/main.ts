import { FileAppend } from 'type-ahk/ahk'
import { resizableBuffers } from './scenario.js'

FileAppend(resizableBuffers(), '*', 'UTF-8-RAW')
