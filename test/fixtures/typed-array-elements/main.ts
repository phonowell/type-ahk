import { FileAppend } from 'type-ahk/ahk'
import { typedArrayElements, typedArrayOperations } from './scenario.js'

FileAppend(typedArrayElements() + '\n' + typedArrayOperations(), '*', 'UTF-8-RAW')
