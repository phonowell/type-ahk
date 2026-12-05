import { FileAppend } from 'type-ahk/ahk'
import { propertyEnumeration } from './scenario.js'

propertyEnumeration().then((result) => FileAppend(result, '*', 'UTF-8-RAW'))
