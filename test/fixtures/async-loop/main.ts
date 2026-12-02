import { FileAppend } from 'type-ahk/ahk'
import { asyncLoops } from './scenario.ts'

asyncLoops().then((result) => FileAppend(result, '*', 'UTF-8-RAW'))
