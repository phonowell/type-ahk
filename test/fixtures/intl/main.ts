import { FileAppend } from 'type-ahk/ahk'
import { internationalization } from './scenario.ts'

FileAppend(internationalization(), '*', 'UTF-8-RAW')
