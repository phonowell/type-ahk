import { FileAppend } from 'type-ahk/ahk'
import { branches } from './scenario.ts'

FileAppend(branches(), '*', 'UTF-8-RAW')
