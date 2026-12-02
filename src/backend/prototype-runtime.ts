export const prototypeRuntime = `ts_runtime_objectCreate(prototype) {
    return ts_runtime_objectSetPrototype(ts_runtime_RecordMap(), prototype)
}

ts_runtime_objectGetPrototype(value) {
    if value is ts_runtime_RecordMap
        return value.GetPrototype()
    if !IsObject(value) || ts_runtime_isNullish(value) ||
        Type(value) == "ts_runtime_BigInt" || Type(value) == "ts_runtime_SymbolValue"
        throw TypeError("Object.getPrototypeOf requires a record or class object")
    base := ObjGetBase(value)
    if base == Object.Prototype
        return ts_runtime_objectPrototype()
    if base == Object || base == Class.Prototype
        return Func.Prototype
    return base
}

ts_runtime_objectSetPrototype(value, prototype) {
    if !(value is ts_runtime_RecordMap) || !(prototype is ts_runtime_RecordMap) && prototype != ts_runtime_null()
        throw TypeError("Expected a record and a record or null prototype")
    if prototype == value.GetPrototype()
        return value
    if value == ts_runtime_objectPrototype() || HasProp(value, "LexicalKeys")
        throw TypeError("This object's prototype is immutable")
    cursor := prototype
    while cursor is ts_runtime_RecordMap {
        if cursor == value
            throw TypeError("Cyclic prototype value")
        cursor := cursor.GetPrototype()
    }
    value.PrototypeLink := prototype
    return value
}

ts_runtime_objectHasOwn(value, key) {
    key := ts_runtime_propertyKey(key)
    if value is ts_runtime_RecordMap
        return value.HasOwnKey(key)
    if !IsObject(value) || ts_runtime_isNullish(value) ||
        Type(value) == "ts_runtime_BigInt" || Type(value) == "ts_runtime_SymbolValue"
        throw TypeError("Object.hasOwn requires a record or class object")
    if Type(key) == "String" && key == "prototype" && ObjHasOwnProp(value, "Prototype")
        return true
    return ObjHasOwnProp(value, ts_runtime_classKey(key))
}

ts_runtime_literalPrototype(record, prototype) {
    if prototype is ts_runtime_RecordMap || prototype == ts_runtime_null()
        ts_runtime_objectSetPrototype(record, prototype)
    return record
}`
