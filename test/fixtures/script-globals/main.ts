// @ts-nocheck
"use strict"
import { FileAppend } from 'type-ahk/ahk'

const root: any = this
const arrow = () => this
const initiallyUndefined = Object.hasOwn(root, 'counter') && counter === undefined
const hoisted = increment(1) === 2 && root.increment === increment
var counter = 3
root.counter = 4
const fromRoot = counter
const checked = ++counter
const fromWrite = root.counter === checked
const { value: extra } = { value: 8 }
const globalValue = Object.getOwnPropertyDescriptor(root, 'counter')

function increment(value) { return value + 1 }
root.increment = value => value + 2
const fromFunction = increment(4)
root.added = 1
const fromMissing = added === 1
delete root.added
let strictWrite = false
try {
  absent = 1
} catch (error) {
  strictWrite = error instanceof ReferenceError
}

FileAppend(`${arrow() === globalThis}/${initiallyUndefined}/${hoisted}/${fromRoot}/${fromFunction}/${fromWrite && fromMissing}/${globalValue?.enumerable && globalValue?.configurable === false && !Object.hasOwn(root, 'extra')}/${typeof added}/${strictWrite}`, '*')

// The optimized prefix must commit only complete iterations. The fifth
// comparison fails and the ordinary body has to see exactly five increments.
function lowDigit(byte) {
  var alphabet = '0123456789abcdef'
  return alphabet[byte & 15]
}
var scalarCount = 0
var firstMismatch = -1
for (var byte = 0; byte <= 15; byte++) {
  var digitText = '' + lowDigit(byte)
  scalarCount++
  if (digitText === String.fromCharCode(48 + (byte & 3))) continue
  firstMismatch = byte
  break
}
if (scalarCount !== 5 || firstMismatch !== 4 || digitText !== '4') throw Error('scalar fallback')

const nested = Function('return function nested(){\n<!-- inside\n--> close\nreturn 1\n}')()
if (nested() !== 1 || nested.toString() !== 'function nested(){\n<!-- inside\n--> close\nreturn 1\n}')
  throw Error('nested Function source')

class EscapedStatic { static constr\u0075ctor() { return 42 } constructor() {} }
class QuotedStatic { static "constructor"() { return 43 } }
if (EscapedStatic.constructor() !== 42 || QuotedStatic.constructor() !== 43 ||
    !(new EscapedStatic() instanceof EscapedStatic)) throw Error('static constructor')

class Roles {
  constr\u0075ctor(value) { this.value = value }
  static *constructor() { yield 42 }
}
class Accessors {
  static get constructor() { return 7 }
}
if (new Roles(9).value !== 9 || Roles.constructor().next().value !== 42 ||
    Accessors.constructor !== 7 || Roles.constructor.toString() !== '*constructor() { yield 42 }')
  throw Error('constructor roles')
const generatedClass = Function('return class { static constructor() { return 43 } }')()
if (generatedClass.constructor() !== 43) throw Error('generated static method')

const mixed = Function('var x; for ([x="x" in {}] of [[]]) {} class C { static constructor() { return 17 } } return [x, C.constructor()]')()
if (mixed[0] !== false || mixed[1] !== 17) throw Error('combined JS repairs')
