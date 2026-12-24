import { arrayProtocolRuntime } from './array-prototype-runtime.js'
import { objectProtocolRuntime } from './object-intrinsic-runtime.js'
import { bigintProtocol } from './bigint-intrinsic-runtime.js'
import { scalarIntrinsicProtocol } from './scalar-intrinsic-runtime.js'
import { stringProtocolRuntime } from './string-prototype-runtime.js'
import type { Expression, Script } from '../ahk.js'
import { arrayPrototypeMethods } from '../array-methods.js'

// Direct implementations only. None of these operations exposes the public
// built-in tables or looks up an arbitrary user-supplied property. Iteration,
// construction, indexed reads and primitive conversion still use JS protocols.
const direct = new Set([
  'dynamicRead', 'dynamicInvoke', 'undefined', 'null', 'snapshot', 'truthy', 'strictEqual', 'isNullish', 'typeOfOperator',
  'arithmetic', 'stepNumeric', 'toNumeric', 'numberRemainder', 'numberConstant', 'numberConvert',
  'relational', 'toString', 'stringConvert', 'stringMethod', 'stringSplit', 'unicodeCase', 'stringUnicode',
  'arraySize', 'arrayCreate', 'arrayWithHoles', 'arrayLikeGet', 'arrayGet', 'arrayPush', 'arraySlice',
  'arrayJoin', 'arraySort', 'arrayToSorted', 'arrayMap', 'arrayFilter', 'arrayReduce', 'arraySome',
  'arrayEvery', 'arrayEach', 'arrayAtIndex', 'arrayReverse', 'arrayPop', 'arrayShift', 'arrayUnshift',
  'arrayIncludes', 'arrayIndexOf', 'arrayLastIndexOf', 'arrayHasIndexedPrototype', 'arrayLikeReadPresent',
  'arrayLike', 'arrayLikeLength', 'arrayDefineElement', 'arraySpeciesCreate', 'arraySet',
  'functionSource', 'functionArity', 'functionDisplayName', 'nativeCallback', 'createError',
  'JSMap', 'mapSet', 'mapGet', 'mapDelete', 'mapClear', 'syncIterator', 'iteratorDone',
  'iteratorValue', 'patternIterator', 'Uint8Array', 'mathMethod', 'setIconTip',
].map(name => 'ts_runtime_' + name.toLowerCase()))

// A key shared with a string operation needs both receiver families. Until
// both are independently selectable, retain the full tables for those keys.
const arrayOnly = new Set(Object.keys(arrayPrototypeMethods).filter(key =>
  !['at', 'concat', 'slice', 'indexOf', 'lastIndexOf', 'includes', 'toLocaleString'].includes(key)))

export function protocolDemand(script: Script, roots: readonly string[]): Set<string> | undefined {
  if (script.opaqueRuntime || script.runtime.has('scriptGlobal') || !roots.every(name => direct.has(name))) return
  const requested = new Set<string>()
  if (!roots.some(name => ['ts_runtime_dynamicread', 'ts_runtime_arrayget', 'ts_runtime_arrayset'].includes(name)))
    return requested
  function inspect(node: unknown): boolean {
    if (!node || typeof node !== 'object') return true
    if ('kind' in node && node.kind === 'call') {
      const { callee, args } = node as Extract<Expression, { kind: 'call' }>
      if (callee.kind === 'name') {
        const key = args[1]
        if (callee.text === 'ts_runtime_dynamicRead') {
          if (key?.kind !== 'string' || !arrayOnly.has(key.value)) return false
          requested.add(key.value)
        }
        // A TS number annotation alone cannot exclude property names.
        if ((callee.text === 'ts_runtime_arrayGet' || callee.text === 'ts_runtime_arraySet') &&
            key?.kind !== 'number') return false
      }
    }
    return Object.values(node).every(inspect)
  }
  if (!inspect(script.statements)) return
  if (roots.includes('ts_runtime_dynamicread') && !requested.size) return
  return requested
}

export const protocols = {
  arrayPrototype: arrayProtocolRuntime,
  objectIntrinsic: objectProtocolRuntime,
  bigintIntrinsic: bigintProtocol,
  scalarIntrinsic: scalarIntrinsicProtocol,
  stringPrototype: stringProtocolRuntime,
}
