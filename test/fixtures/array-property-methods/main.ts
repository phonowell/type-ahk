import { FileAppend } from 'type-ahk/ahk'
import { arrayPropertyMethods } from './scenario.ts'

FileAppend(arrayPropertyMethods(), '*', 'UTF-8-RAW')
