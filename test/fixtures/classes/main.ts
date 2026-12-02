import { FileAppend } from 'type-ahk/ahk'
import { classes } from './scenario.ts'

FileAppend(classes(), '*', 'UTF-8-RAW')
