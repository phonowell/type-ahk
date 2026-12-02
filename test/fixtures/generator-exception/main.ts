import { FileAppend } from 'type-ahk/ahk'
import { generatorExceptions } from './scenario.ts'

FileAppend(generatorExceptions(), '*', 'UTF-8-RAW')
