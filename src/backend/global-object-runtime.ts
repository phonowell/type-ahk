import type { RuntimeFunction } from '../ahk.js'
import { binaryStorageConstructors } from '../binary-storage.js'
import { errorConstructors } from '../error-intrinsics.js'
import { keyedConstructors } from '../keyed-collections.js'
import { typedArrays } from '../typed-arrays.js'
import { uriGlobals } from '../uri.js'

const singletons = {
  Array: 'arrayIntrinsic', Atomics: 'atomicsIntrinsic', BigInt: 'bigintIntrinsic', Date: 'dateIntrinsic',
  Intl: 'intlObject', JSON: 'jsonIntrinsic', Math: 'mathObject', Object: 'objectIntrinsic',
  Promise: 'promiseIntrinsic', Proxy: 'proxyIntrinsic', RegExp: 'regexpIntrinsic',
  String: 'stringIntrinsic', Symbol: 'symbolIntrinsic',
} satisfies Record<string, RuntimeFunction>

const families = [
  [['Boolean', 'Number'], 'scalarIntrinsic', 'scalarIntrinsic'],
  [Object.keys(errorConstructors), 'errorIntrinsic', 'errorIntrinsic'],
  [binaryStorageConstructors, 'binaryIntrinsic', 'binaryIntrinsic'],
  [keyedConstructors, 'keyedIntrinsic', 'keyedIntrinsic'],
  [['WeakRef', 'FinalizationRegistry'], 'weakReferences', 'weakReferenceIntrinsic'],
  [Object.keys(typedArrays), 'typedArrayIntrinsic', 'typedArrayIntrinsic'],
  [['isFinite', 'isNaN', 'parseFloat', 'parseInt'], 'scalarIntrinsic', 'globalNumberIntrinsic'],
  [uriGlobals, 'uri', 'uriIntrinsic'],
] as const

const globals = [
  ['Function', 'ts_runtime_functionIntrinsic()'] as const,
  ['eval', 'ts_runtime_evalIntrinsic()'] as const,
  ['Reflect', 'ts_runtime_reflectIntrinsic()'] as const,
  ...Object.entries(singletons).map(([key, helper]) => [key, `ts_runtime_${helper}()`] as const),
  ...families.flatMap(([keys, , helper]) => [...keys].map(key => [key, `ts_runtime_${helper}("${key}")`] as const)),
]

export const globalObjectDependencies: RuntimeFunction[] = [
  'intrinsicFunction', 'numberSpecial', 'reflect', 'functionPrototype',
  ...new Set([...Object.values(singletons), ...families.map(([, helper]) => helper)]),
]

export const globalObjectRuntime = `ts_runtime_globalObject() {
    static object := ts_runtime_createGlobalObject()
    return object
}

ts_runtime_createGlobalObject() {
    object := ts_runtime_RecordMap()
    ts_runtime_intrinsicProperty(object, "globalThis", object, true, true)
    ts_runtime_intrinsicProperty(object, "undefined", ts_runtime_undefined(), false, false)
    ts_runtime_intrinsicProperty(object, "NaN", ts_runtime_numberConstant("nan"), false, false)
    ts_runtime_intrinsicProperty(object, "Infinity", ts_runtime_numberConstant("positiveInfinity"), false, false)
${globals.map(([key, expression]) =>
  `    ts_runtime_intrinsicProperty(object, "${key}", ${expression}, true, true)`).join('\n')}
    return object
}`

export const scriptGlobalRuntime = `ts_runtime_scriptDeclare(key, value := unset) {
    globalObject := ts_runtime_globalObject()
    current := globalObject.OwnDescriptor(key)
    if !IsSet(value) {
        if !current
            ts_runtime_defineOwnDescriptor(globalObject, key, ts_runtime_dataDescriptor(ts_runtime_undefined(), true, true, false))
        return
    }
    if !current || current["configurable"] {
        ts_runtime_defineOwnDescriptor(globalObject, key, ts_runtime_dataDescriptor(value, true, true, false))
        return
    }
    if !current.Get("writable", false) || !current["enumerable"]
        throw TypeError("Cannot declare global function " . key)
    ts_runtime_defineOwnDescriptor(globalObject, key, Map("value", value))
}

ts_runtime_loopInput(key) {
    if ts_runtime_scriptLexicals().Has(key)
        return ts_runtime_undefined()
    return ts_runtime_globalObject().Get(key, ts_runtime_undefined())
}

ts_runtime_loopPrimitive(value, kind) {
    return kind == "string" ? value is String
        : value is Float && Abs(value) <= 2147483647 && value == Integer(value)
}

ts_runtime_loopWritable(key) {
    object := ts_runtime_globalObject()
    return object.HasOwnKey(key) && !object.Accessors.Has(key) && !ts_runtime_scriptLexicals().Has(key)
        && (!object.Attributes.Has(key) || object.Attributes[key].Writable)
}

ts_runtime_loopTable(key, fn) {
    static tables := Map()
    if ts_runtime_loopInput(key) != fn
        return false
    if !tables.Has(fn) {
        values := []
        Loop 256
            values.Push(fn(Float(A_Index - 1)))
        tables[fn] := values
    }
    return tables[fn]
}

ts_runtime_scriptLexicals() {
    static cells := Map()
    return cells
}

ts_runtime_scriptRead(key) {
    static cells := ts_runtime_scriptLexicals()
    if cells.Count && cells.Has(key) {
        cell := cells[key]
        if !cell.HasOwnProp("Value")
            throw UnsetError(key . " is not initialized", -1)
        return cell.Value
    }
    static missing := {}
    static globalObject := ts_runtime_globalObject()
    value := globalObject.Get(key, missing)
    if value != missing
        return value
    if !globalObject.Has(key)
        throw UnsetError(key . " is not defined", -1)
    return globalObject[key]
}

ts_runtime_scriptTypeOf(key) {
    return ts_runtime_typeOfOperator(ts_runtime_scriptLexicals().Has(key) ? ts_runtime_scriptRead(key) : ts_runtime_globalObject()[key])
}

ts_runtime_scriptHas(key) => ts_runtime_scriptLexicals().Has(key) || ts_runtime_globalObject().Has(key)

ts_runtime_scriptWriteResolved(key, resolved, value) {
    if !resolved
        throw UnsetError(key . " is not defined", -1)
    return ts_runtime_scriptWrite(key, true, value)
}

ts_runtime_emptyWith(value) {
    if ts_runtime_isNullish(value)
        throw TypeError("Cannot use a nullish value in with")
}

ts_runtime_checkGlobalLexical(key) {
    current := ts_runtime_globalObject().OwnDescriptor(key)
    if current && !current["configurable"]
        throw ts_runtime_SyntaxError("Restricted global binding " . key)
}

ts_runtime_scriptWrite(key, strict, value) {
    static cells := ts_runtime_scriptLexicals()
    if cells.Count && cells.Has(key) {
        cell := cells[key]
        if !cell.HasOwnProp("Value")
            throw UnsetError(key . " is not initialized", -1)
        if !cell.Mutable
            throw TypeError("Cannot assign to constant " . key)
        return cell.Value := value
    }
    static globalObject := ts_runtime_globalObject()
    if strict && !globalObject.Has(key)
        throw UnsetError(key . " is not defined", -1)
    if !globalObject.TrySet(key, value, globalObject) && strict
        throw TypeError("Cannot assign to global property " . key)
    return value
}

ts_runtime_scriptDelete(key) {
    if ts_runtime_scriptLexicals().Has(key)
        return false
    globalObject := ts_runtime_globalObject()
    current := globalObject.OwnDescriptor(key)
    if current {
        if !current["configurable"]
            return false
        globalObject.Delete(key)
    }
    return true
}`
