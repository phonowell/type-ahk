import { FileAppend } from 'type-ahk/ahk'
import { arrayDescriptors } from './scenario.ts'

FileAppend(arrayDescriptors(), '*', 'UTF-8-RAW')
