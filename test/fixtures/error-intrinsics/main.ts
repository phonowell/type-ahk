import { FileAppend } from 'type-ahk/ahk'
import { errorIntrinsics } from './scenario.js'

// Node 22 lacks the global SuppressedError constructor.
const combined = new SuppressedError(1, 2, 'combined')
if (combined.error !== 1 || combined.suppressed !== 2 || combined.message !== 'combined' ||
    combined.name !== 'SuppressedError' || SuppressedError.length !== 3 || Object.keys(combined).length)
  throw new Error('suppressed error properties')

FileAppend(await errorIntrinsics(), '*', 'UTF-8-RAW')
