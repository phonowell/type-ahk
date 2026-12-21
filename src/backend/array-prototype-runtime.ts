import { arrayMethods } from '../array-methods.js'

const arities: Readonly<Record<string, number>> = {
  copyWithin: 2, slice: 2, splice: 2, toSpliced: 2, with: 2,
  flat: 0, toLocaleString: 0, pop: 0, reverse: 0, shift: 0, toReversed: 0,
}

const methods = { ...arrayMethods, push: 'ts_runtime_arrayPush', toLocaleString: 'ts_runtime_arrayLocaleString' }
const installMethods = Object.entries(methods).map(([key, target]) =>
  `    ts_runtime_intrinsicProperty(prototype, "${key}", ts_runtime_IntrinsicFunction("${key}", ${arities[key] ?? 1}.0, ${target}, false, true), true, true)`,
).join('\n')

export const arrayPrototypeRuntime = `ts_runtime_installArrayPrototype(prototype) {
    ts_runtime_installArrayConstructor(prototype)
${installMethods}
    ts_runtime_intrinsicProperty(prototype, "toString", ts_runtime_arrayToStringIntrinsic(), true, true)
    for mode in ["entries", "keys", "values"] {
        method := ts_runtime_IntrinsicFunction(mode, 0.0, ts_runtime_arrayIteratorMethod.Bind(mode), false, true)
        ts_runtime_intrinsicProperty(prototype, mode, method, true, true)
    }
    prototype.ts_runtime_originalValues := prototype["values"]
    ts_runtime_intrinsicProperty(prototype, ts_runtime_wellKnownSymbol("iterator"), prototype["values"], true, true)
    names := ts_runtime_RecordMap()
    names.PrototypeLink := ts_runtime_null()
    for key in ["at", "copyWithin", "entries", "fill", "find", "findIndex", "findLast", "findLastIndex",
        "flat", "flatMap", "includes", "keys", "toReversed", "toSorted", "toSpliced", "values"]
        names.SetData(key, true)
    ts_runtime_intrinsicProperty(prototype, ts_runtime_wellKnownSymbol("unscopables"), names, false, true)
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
