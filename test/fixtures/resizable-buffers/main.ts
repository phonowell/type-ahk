import { FileAppend } from 'type-ahk/ahk'
import { resizableBuffers } from './scenario.js'

// Node 22 still reads the prototype before checking the maximum. Assert the specified order directly.
const target = Object.defineProperty(function () {}.bind(null), 'prototype', {
  get() { throw new Error('premature prototype read') },
})
for (const ctor of [ArrayBuffer, SharedArrayBuffer]) {
  try {
    Reflect.construct(ctor, [4, { maxByteLength: 2 }], target)
    throw new Error('missing length check')
  } catch (error) {
    if (!(error instanceof RangeError)) throw error
  }
}

const empty = new Uint8Array(new ArrayBuffer(0, { maxByteLength: 8 }))
if (Reflect.preventExtensions(empty) || !Object.isExtensible(empty)) throw new Error('tracking view integrity')

FileAppend(resizableBuffers(), '*', 'UTF-8-RAW')
