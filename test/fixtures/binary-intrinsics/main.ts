import { FileAppend } from 'type-ahk/ahk'
import { binaryIntrinsics } from './scenario.js'

FileAppend(binaryIntrinsics(), '*', 'UTF-8-RAW')
