import { FileAppend } from 'type-ahk/ahk'
import { objectIntrinsics } from './scenario.js'

FileAppend(objectIntrinsics(), '*', 'UTF-8-RAW')
