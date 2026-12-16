import { FileAppend } from 'type-ahk/ahk'
import { dataViewMetadata } from './scenario.js'

FileAppend(dataViewMetadata(), '*', 'UTF-8-RAW')
