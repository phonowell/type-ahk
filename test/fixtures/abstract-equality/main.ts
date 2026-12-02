import { FileAppend } from 'type-ahk/ahk'
import { abstractEquality } from './scenario.ts'

FileAppend(abstractEquality(), '*', 'UTF-8-RAW')
