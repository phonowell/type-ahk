import { FileAppend } from 'type-ahk/ahk'
import { atomicInteger } from './scenario.js'

FileAppend(atomicInteger(), '*', 'UTF-8-RAW')
