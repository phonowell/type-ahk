import { FileAppend } from 'type-ahk/ahk'
import { objectStringPrototypes } from './scenario.ts'

FileAppend(objectStringPrototypes(), '*', 'UTF-8-RAW')
