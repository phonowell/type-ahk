import { installMethods } from './method-table.js'

const methods = [
  ['hasOwnProperty', 1, 'ts_runtime_recordHasOwnProperty'],
  ['isPrototypeOf', 1, 'ts_runtime_objectIsPrototypeOf'],
  ['propertyIsEnumerable', 1, 'ts_runtime_propertyIsEnumerable'],
  ['toLocaleString', 0, 'ts_runtime_objectLocaleString'],
  ['toString', 0, 'ts_runtime_objectPrototypeString'],
  ['valueOf', 0, 'ts_runtime_objectPrototypeValue'],
] as const

export function objectPrototypeMethods(keys?: ReadonlySet<string>) {
  const definitions = installMethods('prototype', methods.filter(([key]) =>
    !keys || key === 'toString' || key === 'valueOf' || keys.has(key)))
  const legacy = !keys || [...keys].some(key => /^__(define|lookup)(Getter|Setter)__$/.test(key))

  return `ts_runtime_installObjectPrototype() {
    prototype := ts_runtime_RecordMap()
    prototype.PrototypeLink := ts_runtime_null()
    prototype.ArrayIndexWritesObserved := false
    ts_runtime_Realm.Root := prototype
${definitions}
${legacy ? `    for suffix, field in Map("Getter__", "get", "Setter__", "set") {
        name := "__define" . suffix
        method := ts_runtime_IntrinsicFunction(name, 2.0, ts_runtime_defineLegacyAccessor.Bind(field), false, true)
        ts_runtime_intrinsicProperty(prototype, name, method)
        name := "__lookup" . suffix
        method := ts_runtime_IntrinsicFunction(name, 1.0, ts_runtime_lookupLegacyAccessor.Bind(field), false, true)
        ts_runtime_intrinsicProperty(prototype, name, method)
    }` : ''}
    getter := ts_runtime_IntrinsicFunction("get __proto__", 0.0, ts_runtime_objectLegacyGetPrototype, false, true)
    setter := ts_runtime_IntrinsicFunction("set __proto__", 1.0, ts_runtime_objectLegacySetPrototype, false, true)
    prototype.StoreDescriptor("__proto__", Map("get", getter, "set", setter, "enumerable", false, "configurable", true))
    prototype.ts_runtime_objectConstructor := ts_runtime_newObjectIntrinsic(prototype)
}

ts_runtime_defineLegacyAccessor(field, receiver, key := unset, callback := unset, *) {
    object := ts_runtime_objectPrototypeValue(receiver)
    if !IsSet(callback) || ts_runtime_typeOf(callback) != "function"
        throw TypeError("Expected a callable accessor")
    ts_runtime_defineOwnDescriptor(object, ts_runtime_propertyKey(key ?? ts_runtime_undefined()),
        Map(field, callback, "enumerable", true, "configurable", true))
    return ts_runtime_undefined()
}

ts_runtime_lookupLegacyAccessor(field, receiver, key := unset, *) {
    object := ts_runtime_objectPrototypeValue(receiver)
    property := ts_runtime_propertyKey(key ?? ts_runtime_undefined())
    while object != ts_runtime_null() {
        descriptor := ts_runtime_ownPropertyDescriptor(object, property)
        if descriptor
            return descriptor.Get(field, ts_runtime_undefined())
        object := ts_runtime_objectGetPrototype(object)
    }
    return ts_runtime_undefined()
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
    array := ts_runtime_arrayIsArray(object)
    tag := ts_runtime_dynamicRead(object, ts_runtime_wellKnownSymbol("toStringTag"))
    if Type(tag) != "String" {
        if array
            tag := "Array"
        else if object is Error
            tag := "Error"
        else if ObjHasOwnProp(object, "ts_runtime_scalarPrototypeKind")
            tag := object.ts_runtime_scalarPrototypeKind
        else if ObjHasOwnProp(object, "ts_runtime_numberData")
            tag := "Number"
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
}

export const objectPrototypeMethodsRuntime = objectPrototypeMethods()
