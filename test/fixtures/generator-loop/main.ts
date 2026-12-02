import { FileAppend } from 'type-ahk/ahk'
import { generatorLoops } from './scenario.ts'

FileAppend(generatorLoops(), '*', 'UTF-8-RAW')
