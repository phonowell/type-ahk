import { FileAppend } from 'type-ahk/ahk'
import { lexicalSuper } from './scenario.ts'

FileAppend(await lexicalSuper(), '*', 'UTF-8-RAW')
