import { FileAppend } from 'type-ahk/ahk'
import { builtInPrototypes } from './scenario.js'

FileAppend(builtInPrototypes(), '*')
