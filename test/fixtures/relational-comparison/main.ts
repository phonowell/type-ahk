import { FileAppend } from 'type-ahk/ahk'
import { relationalComparison } from './scenario.ts'

FileAppend(relationalComparison(), '*', 'UTF-8-RAW')
