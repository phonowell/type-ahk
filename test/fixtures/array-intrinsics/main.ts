import { FileAppend } from 'type-ahk/ahk'
import { arrayIntrinsics } from './scenario.js'

FileAppend(arrayIntrinsics(), '*', 'UTF-8-RAW')
