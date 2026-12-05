import { FileAppend } from 'type-ahk/ahk'
import { objectPromise } from './scenario.js'

FileAppend(await objectPromise(), '*', 'UTF-8-RAW')
