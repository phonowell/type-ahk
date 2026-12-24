import { installMethods } from './method-table.js'
import { arrayPrototypeMethods } from '../array-methods.js'

const arities: Readonly<Record<string, number>> = {
  copyWithin: 2, slice: 2, splice: 2, toSpliced: 2, with: 2,
  flat: 0, toLocaleString: 0, pop: 0, reverse: 0, shift: 0, toReversed: 0,
}

// A missing demand set means observable prototypes. Preserve the original
// order for both complete tables and their demanded subsequences.
export function arrayPrototype(requested?: ReadonlySet<string>, pipelineGuard = !requested) {
  const registrations = installMethods('prototype', Object.entries(arrayPrototypeMethods)
    .filter(([key]) => !requested || key === 'join' || requested.has(key))
    .map(([key, target]) => [key, arities[key] ?? 1, target!]))
  const modes = ['entries', 'keys', 'values'].filter(key => !requested || key === 'values' || requested.has(key))
  const guarded = ['map', 'filter', 'reduce'].filter(key => !requested || requested.has(key))
  const pipeline = !pipelineGuard ? '' : `
    prototype.ts_runtime_pipelineMethods := Map(${guarded.map(key => `"${key}", prototype["${key}"]`).join(', ')})`
  return `ts_runtime_installArrayPrototype() {
    prototype := ts_runtime_builtInPrototype("Array")
    prototype.ArrayIndexWritesObserved := false
    ts_runtime_installArrayConstructor(prototype)
${registrations}${pipeline}
    ts_runtime_intrinsicProperty(prototype, "toString", ts_runtime_arrayToStringIntrinsic())
    for mode in [${modes.map(key => `"${key}"`).join(', ')}] {
        method := ts_runtime_IntrinsicFunction(mode, 0.0, ts_runtime_arrayIteratorMethod.Bind(mode), false, true)
        ts_runtime_intrinsicProperty(prototype, mode, method)
    }
    prototype.ts_runtime_originalValues := prototype["values"]
    ts_runtime_intrinsicProperty(prototype, ts_runtime_wellKnownSymbol("iterator"), prototype["values"])
${!requested || requested.has('unscopables') ? `    names := ts_runtime_RecordMap()
    names.PrototypeLink := ts_runtime_null()
    for key in ["at", "copyWithin", "entries", "fill", "find", "findIndex", "findLast", "findLastIndex",
        "flat", "flatMap", "includes", "keys", "toReversed", "toSorted", "toSpliced", "values"]
        names.SetData(key, true)
    ts_runtime_intrinsicProperty(prototype, ts_runtime_wellKnownSymbol("unscopables"), names, false, true)` : ''}
}

ts_runtime_arrayToStringIntrinsic() {
    static method := ts_runtime_IntrinsicFunction("toString", 0.0, ts_runtime_arrayToString, false, true)
    return method
}

ts_runtime_arrayLocaleString(receiver, locales := unset, options := unset, extra*) {
    items := ts_runtime_arrayLike(receiver)
    length := ts_runtime_arrayLikeLength(items)
    static active := Map()
    if active.Has(items)
        return ""
    active[items] := true
    try {
        result := ""
        Loop length {
            if A_Index > 1
                result .= ","
            item := ts_runtime_arrayLikeGet(items, A_Index - 1)
            if !ts_runtime_isNullish(item) {
                method := ts_runtime_dynamicRead(item, "toLocaleString")
                result .= ts_runtime_stringCoerce(ts_runtime_dynamicInvoke(method, item,
                    locales ?? ts_runtime_undefined(), options ?? ts_runtime_undefined()))
            }
        }
        return result
    } finally {
        active.Delete(items)
    }
}

ts_runtime_arrayToString(receiver, *) {
    object := ts_runtime_arrayLike(receiver)
    join := ts_runtime_dynamicRead(object, "join")
    return ts_runtime_typeOf(join) == "function" ? ts_runtime_dynamicInvoke(join, object)
        : ts_runtime_objectPrototypeString(object)
}`

}

export const arrayPrototypeRuntime = arrayPrototype()
export const arrayProtocolRuntime = arrayPrototype(new Set())
