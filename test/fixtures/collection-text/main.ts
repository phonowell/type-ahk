import { FileAppend } from 'type-ahk/ahk'
import { collectionText } from './scenario.js'

FileAppend(collectionText(), '*', 'UTF-8-RAW')
