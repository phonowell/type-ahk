export const prototypeRuntime = `ts_runtime_objectCreate(prototype) {
    return ts_runtime_objectSetPrototype(ts_runtime_RecordMap(), prototype)
}

ts_runtime_objectGetPrototype(value) {
    if value is ts_runtime_RecordMap
        return value.GetPrototype()
    throw TypeError("Object.getPrototypeOf requires a record")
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
    if value is ts_runtime_RecordMap
        return value.HasOwnKey(ts_runtime_propertyKey(key))
    throw TypeError("Object.hasOwn requires a record")
}

ts_runtime_literalPrototype(record, prototype) {
    if prototype is ts_runtime_RecordMap || prototype == ts_runtime_null()
        ts_runtime_objectSetPrototype(record, prototype)
    return record
}`
