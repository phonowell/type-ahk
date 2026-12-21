import { FileAppend } from 'type-ahk/ahk'
import { functionPrototypeInvocation } from './scenario.js'

FileAppend(functionPrototypeInvocation(), '*', 'UTF-8-RAW')

function commentValue(unit: string) { return eval('//note' + unit + '42') }
if (commentValue(' ') !== undefined || commentValue('\u2028') !== 42) throw Error('line break')
if (Object.keys({ '\0': 1 })[0] !== '\0') throw Error('NUL key')
