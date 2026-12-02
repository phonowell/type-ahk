import { FileAppend } from 'type-ahk/ahk'
import { computedClassKeys } from './scenario.ts'

FileAppend(computedClassKeys(), '*', 'UTF-8-RAW')
