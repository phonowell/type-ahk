import { FileAppend } from 'type-ahk/ahk'
import { objectPrototypes } from './scenario.js'

FileAppend(objectPrototypes(), '*')
