import { FileAppend } from 'type-ahk/ahk'
import { functionPrototypeInvocation } from './scenario.js'

FileAppend(functionPrototypeInvocation(), '*', 'UTF-8-RAW')
