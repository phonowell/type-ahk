import { FileAppend } from 'type-ahk/ahk'
import { unresolvedIdentifiers } from './scenario.ts'

FileAppend(unresolvedIdentifiers(), '*', 'UTF-8-RAW')
