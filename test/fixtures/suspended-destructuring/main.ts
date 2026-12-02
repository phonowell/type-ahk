import { FileAppend } from 'type-ahk/ahk'
import { suspendedDestructuring } from './scenario.js'

FileAppend(await suspendedDestructuring(), '*')
