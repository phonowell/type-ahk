import { FileAppend } from 'type-ahk/ahk'
import { arrayInvariants } from './scenario.ts'

FileAppend(arrayInvariants(), '*', 'UTF-8-RAW')
