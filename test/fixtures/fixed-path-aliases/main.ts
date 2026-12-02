import { FileAppend } from 'type-ahk/ahk'
import { fixedPathAliases } from './scenario.js'

fixedPathAliases().then((value) => FileAppend(value, '*'))
