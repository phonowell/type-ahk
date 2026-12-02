import { FileAppend } from 'type-ahk/ahk'
import { jsonImportAttributes } from './scenario.ts'

FileAppend(await jsonImportAttributes(), '*')
