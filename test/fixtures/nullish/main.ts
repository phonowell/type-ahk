import { FileAppend } from 'type-ahk/ahk'
import { nullish } from './scenario.ts'

FileAppend(nullish(true) + '\n' + nullish(false), '*', 'UTF-8-RAW')
