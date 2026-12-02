import { FileAppend } from 'type-ahk/ahk'
import { asyncFlow } from './scenario.ts'

asyncFlow().then((value) => FileAppend(value, '*', 'UTF-8-RAW'))
