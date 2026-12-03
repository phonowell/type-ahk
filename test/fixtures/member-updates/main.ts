import { FileAppend } from 'type-ahk/ahk'
import { memberUpdates } from './scenario.js'

memberUpdates().then((result) => FileAppend(result, '*'))
