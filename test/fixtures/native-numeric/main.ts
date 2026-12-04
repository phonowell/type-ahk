import { FileAppend } from 'type-ahk/ahk'
import { nativeNumeric } from './scenario.js'

FileAppend(nativeNumeric() + '\n', '*')
