import { FileAppend } from 'type-ahk/ahk'
import { uriOperations } from './scenario.js'

FileAppend(uriOperations(), '*', 'UTF-8-RAW')

if (decodeURIComponent('%F0%9F%98%80') !== '😀' || decodeURI('%2f') !== '%2f') throw Error('URI bytes')
