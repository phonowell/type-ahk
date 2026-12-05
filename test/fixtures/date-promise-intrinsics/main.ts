import { FileAppend } from 'type-ahk/ahk'
import { datePromiseIntrinsics } from './scenario.ts'

datePromiseIntrinsics().then(
  value => FileAppend(value, '*', 'UTF-8-RAW'),
  error => FileAppend(String(error.message) + '\n' + String(error.stack), '*', 'UTF-8-RAW'),
)
