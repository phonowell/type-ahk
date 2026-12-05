import { FileAppend } from 'type-ahk/ahk'
import { strictArguments } from './scenario.js'

strictArguments().then(value => FileAppend(value, '*', 'UTF-8-RAW'))
