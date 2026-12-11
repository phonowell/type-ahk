import { FileAppend } from 'type-ahk/ahk'
import { errorIntrinsics } from './scenario.js'

FileAppend(await errorIntrinsics(), '*', 'UTF-8-RAW')
