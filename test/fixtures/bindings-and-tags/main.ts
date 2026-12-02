import { FileAppend } from 'type-ahk/ahk'
import { bindingsAndTags } from './scenario.ts'

FileAppend(bindingsAndTags(), '*', 'UTF-8-RAW')
