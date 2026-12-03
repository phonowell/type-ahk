import { FileAppend } from 'type-ahk/ahk'
import { keyedCollections } from './scenario.ts'

FileAppend(keyedCollections(), '*', 'UTF-8-RAW')
