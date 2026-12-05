import { FileAppend } from 'type-ahk/ahk'
import { atomicWaits } from './scenario.js'

FileAppend(await atomicWaits(), '*', 'UTF-8-RAW')
