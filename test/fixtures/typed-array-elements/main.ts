import { FileAppend } from 'type-ahk/ahk'
import { typedArrayElements, typedArrayOperations } from './scenario.js'

// Node 22 differs on out-of-bounds writes through a typed array prototype.
const empty = new Uint8Array(0)
const inherited = Object.create(empty)
let conversions = 0
const numeric = { valueOf() { conversions++; return 1 } }
if (!Reflect.set(inherited, '2', numeric) || Object.hasOwn(inherited, '2') ||
    !Reflect.set(inherited, '2', numeric, empty) || conversions !== 1) throw new Error('inherited typed index')

FileAppend(typedArrayElements() + '\n' + typedArrayOperations(), '*', 'UTF-8-RAW')
