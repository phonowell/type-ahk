import { FileAppend } from 'type-ahk/ahk'
import { classMethodValues } from './scenario.js'

classMethodValues().then(
  value => FileAppend(value, '*', 'UTF-8-RAW'),
  error => FileAppend(String(error) + '\n' + String(error.stack), '*', 'UTF-8-RAW'),
)
