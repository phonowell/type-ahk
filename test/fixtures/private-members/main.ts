import { FileAppend } from 'type-ahk/ahk'
import { privateMembers } from './scenario.ts'

FileAppend(privateMembers(), '*', 'UTF-8-RAW')
