import { FileAppend } from 'type-ahk/ahk'
import { symbolIntrinsics } from './scenario.js'

FileAppend(symbolIntrinsics(), '*', 'UTF-8-RAW')
