import { FileAppend } from 'type-ahk/ahk'
import { functionPrototypeInvocation } from './scenario.js'

FileAppend(functionPrototypeInvocation(), '*', 'UTF-8-RAW')

function commentValue(unit: string) { return eval('//note' + unit + '42') }
if (commentValue(' ') !== undefined || commentValue('\u2028') !== 42) throw Error('line break')
if (Object.keys({ '\0': 1 })[0] !== '\0') throw Error('NUL key')

const evaluate = eval
if (evaluate('/* var */ 1+2') !== 3 || evaluate('"function"') !== 'function' ||
    evaluate('({with:1}).with') !== 1 || evaluate('(() => {var n=3;return n})()') !== 3)
  throw Error('indirect eval declaration scope')
