import { FileAppend } from 'type-ahk/ahk'
import { jsonNamespaceImports } from './scenario.js'

jsonNamespaceImports().then((result) => FileAppend(result, '*'))
