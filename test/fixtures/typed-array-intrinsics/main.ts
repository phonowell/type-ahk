import { FileAppend } from 'type-ahk/ahk'
import { typedArrayIntrinsics } from './scenario.js'

FileAppend(typedArrayIntrinsics(), '*', 'UTF-8-RAW')
