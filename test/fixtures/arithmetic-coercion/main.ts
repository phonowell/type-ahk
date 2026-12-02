import { FileAppend } from 'type-ahk/ahk'
import { arithmeticCoercion } from './scenario.ts'

FileAppend(arithmeticCoercion(), '*', 'UTF-8-RAW')
