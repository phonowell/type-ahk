import { FileAppend } from 'type-ahk/ahk'
import { objectMethods } from './scenario.ts'

FileAppend(objectMethods(), '*', 'UTF-8-RAW')
