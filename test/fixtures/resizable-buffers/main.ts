import { FileAppend } from 'type-ahk/ahk'
import { resizableBuffers } from './scenario.js'

const empty = new Uint8Array(new ArrayBuffer(0, { maxByteLength: 8 }))
if (Reflect.preventExtensions(empty) || !Object.isExtensible(empty)) throw new Error('tracking view integrity')

FileAppend(resizableBuffers(), '*', 'UTF-8-RAW')
