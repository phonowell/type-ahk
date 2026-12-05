const methods = [
  ['hasOwnProperty', 1, 'ts_runtime_recordHasOwnProperty'],
  ['isPrototypeOf', 1, 'ts_runtime_objectIsPrototypeOf'],
  ['propertyIsEnumerable', 1, 'ts_runtime_propertyIsEnumerable'],
  ['toLocaleString', 0, 'ts_runtime_objectLocaleString'],
  ['toString', 0, 'ts_runtime_objectPrototypeString'],
  ['valueOf', 0, 'ts_runtime_objectPrototypeValue'],
] as const

const definitions = methods.map(([key, length, implementation]) =>
  `    ts_runtime_intrinsicProperty(root, "${key}", ts_runtime_IntrinsicFunction("${key}", ${length}.0, ${implementation}, false, true), true, true)`,
).join('\n')

export const objectPrototypeMethodsRuntime = `ts_runtime_installObjectPrototype(root) {
${definitions}
    getter := ts_runtime_IntrinsicFunction("get __proto__", 0.0, ts_runtime_objectLegacyGetPrototype, false, true)
    setter := ts_runtime_IntrinsicFunction("set __proto__", 1.0, ts_runtime_objectLegacySetPrototype, false, true)
    root.StoreDescriptor("__proto__", Map("get", getter, "set", setter, "enumerable", false, "configurable", true))
}

ts_runtime_objectPrototypeValue(receiver, *) {
    if ts_runtime_isNullish(receiver)
        throw TypeError("Object.prototype.valueOf requires a receiver")
    return ts_runtime_objectConvert(receiver)
}

ts_runtime_objectPrototypeString(receiver, *) {
    if receiver == ts_runtime_undefined()
        return "[object Undefined]"
    if receiver == ts_runtime_null()
        return "[object Null]"
    object := ts_runtime_objectConvert(receiver)
    tag := ts_runtime_dynamicRead(object, ts_runtime_wellKnownSymbol("toStringTag"))
    if Type(tag) != "String" {
        if object is Array || object == ts_runtime_builtInPrototype("Array")
            tag := "Array"
        else if object is Error
            tag := "Error"
        else if object is ts_runtime_BoxedString
            tag := "String"
        else if Type(object) == "ts_runtime_RegExp"
            tag := "RegExp"
        else if Type(object) == "ts_runtime_Date"
            tag := "Date"
        else if HasProp(object, "ts_runtime_argumentsObject")
            tag := "Arguments"
        else if object is ts_runtime_PrimitiveBox && Type(object.Value) == "Float"
            tag := "Number"
        else if object is ts_runtime_PrimitiveBox && Type(object.Value) == "Integer"
            tag := "Boolean"
        else if ts_runtime_typeOf(object) == "function"
            tag := "Function"
        else
            tag := "Object"
    }
    return "[object " . tag . "]"
}

ts_runtime_objectLocaleString(receiver, *) {
    if ts_runtime_isNullish(receiver)
        throw TypeError("Object.prototype.toLocaleString requires a receiver")
    return ts_runtime_dynamicInvoke(ts_runtime_dynamicRead(receiver, "toString"), receiver)
}

ts_runtime_objectIsPrototypeOf(receiver, value := unset, *) {
    if !IsSet(value) || !ts_runtime_isObjectValue(value)
        return false
    receiver := ts_runtime_objectPrototypeValue(receiver)
    cursor := ts_runtime_objectGetPrototype(value)
    while ts_runtime_isObjectValue(cursor) {
        if cursor == receiver
            return true
        cursor := ts_runtime_objectGetPrototype(cursor)
    }
    return false
}

ts_runtime_objectLegacyGetPrototype(receiver, *) {
    return ts_runtime_objectGetPrototype(receiver)
}

ts_runtime_objectLegacySetPrototype(receiver, value := unset, *) {
    if ts_runtime_isNullish(receiver)
        throw TypeError("Object.prototype.__proto__ requires a receiver")
    if IsSet(value) && ts_runtime_isObjectValue(receiver) &&
        (value == ts_runtime_null() || ts_runtime_isObjectValue(value))
        ts_runtime_objectSetPrototype(receiver, value)
    return ts_runtime_undefined()
}`
