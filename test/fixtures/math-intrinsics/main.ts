import { FileAppend } from 'type-ahk/ahk'
import { mathIntrinsics } from './scenario.js'

FileAppend(mathIntrinsics(), '*', 'UTF-8-RAW')
