export const objectConvertRuntime = `class ts_runtime_PrimitiveBox {
    __New(value) {
        this.Value := value
    }

    ts_runtime_valueOfMember() => this.Value
}

ts_runtime_objectConvert(value := unset, extra*) {
    if !IsSet(value) || ts_runtime_isNullish(value)
        return ts_runtime_RecordMap()
    if ts_runtime_isObjectValue(value)
        return value
    if Type(value) == "String"
        return ts_runtime_BoxedString(value)
    return ts_runtime_PrimitiveBox(value)
}`

export const prototypeRuntime = `ts_runtime_objectCreate(prototype) {
    return ts_runtime_objectSetPrototype(ts_runtime_RecordMap(), prototype)
}

ts_runtime_objectGetPrototype(value) {
    if ts_runtime_isNullish(value)
        throw TypeError("Cannot get the prototype of null or undefined")
    if value is ts_runtime_RecordMap
        return value.GetPrototype()
    if IsObject(value) && HasProp(value, "ts_runtime_jsTypedArrayName")
        return ts_runtime_builtInPrototype(value.ts_runtime_jsTypedArrayName)
    if value is Error {
        label := ts_runtime_errorIntrinsicLabel(value)
        if label != ""
            return ts_runtime_errorIntrinsic(label)["prototype"]
    }
    if IsObject(value) && ObjHasOwnProp(value, "ts_runtime_nullClassPrototype")
        return ts_runtime_null()
    if IsObject(value) {
        base := ObjGetBase(value)
        if ObjHasOwnProp(base, "ts_runtime_builtinPrototype")
            return ts_runtime_builtInPrototype(base.ts_runtime_builtinPrototype)
        if HasProp(base, "ts_runtime_builtinPrototype")
            return base
    }
    if Type(value) == "ts_runtime_PrimitiveBox"
        return ts_runtime_objectGetPrototype(value.Value)
    if Type(value) == "ts_runtime_BoxedString"
        return ts_runtime_builtInPrototype("String")
    switch Type(value) {
    case "Float": return ts_runtime_builtInPrototype("Number")
    case "Integer": return ts_runtime_builtInPrototype("Boolean")
    case "String": return ts_runtime_builtInPrototype("String")
    case "ts_runtime_BigInt": return ts_runtime_builtInPrototype("BigInt")
    case "ts_runtime_SymbolValue": return ts_runtime_builtInPrototype("Symbol")
    case "Array": return ts_runtime_builtInPrototype("Array")
    case "Func", "Closure", "BoundFunc", "ts_runtime_ReceiverCallable", "ts_runtime_RecordMethod":
        return ts_runtime_builtInPrototype("Function")
    case "ts_runtime_RegExp": return ts_runtime_builtInPrototype("RegExp")
    case "ts_runtime_Promise": return ts_runtime_builtInPrototype("Promise")
    }
    base := ObjGetBase(value)
    if base == Object.Prototype
        return ts_runtime_objectPrototype()
    if base == Object || base == Class.Prototype
        return ts_runtime_builtInPrototype("Function")
    return base
}

ts_runtime_builtInPrototype(kind) {
    static prototypes := Map()
    if !prototypes.Has(kind) {
        prototype := ts_runtime_RecordMap()
        if kind == "Array" || kind == "String" || kind == "Function" {
            prototype.StoreDescriptor("length", Map("value", Float(0), "writable", kind == "Array",
                "configurable", kind == "Function", "enumerable", false))
        }
        if kind == "Function"
            prototype.StoreDescriptor("name", Map("value", "", "writable", false, "configurable", true, "enumerable", false))
        prototypes[kind] := prototype
    }
    return prototypes[kind]
}

ts_runtime_objectSetPrototype(value, prototype) {
    if !ts_runtime_trySetPrototype(value, prototype)
        throw TypeError("Cannot change the object's prototype")
    return value
}

ts_runtime_trySetPrototype(value, prototype) {
    if !IsObject(value) || ts_runtime_isNullish(value)
        throw TypeError("Expected an object receiver")
    if !IsObject(prototype) || ts_runtime_isNullish(prototype) && prototype != ts_runtime_null()
        throw TypeError("Expected an object or null prototype")
    if prototype == ts_runtime_objectGetPrototype(value)
        return true
    isRecord := value is ts_runtime_RecordMap
    isRecordPrototype := prototype is ts_runtime_RecordMap || prototype == ts_runtime_null()
    if isRecord != isRecordPrototype
        throw TypeError("The receiver and prototype have incompatible representations")
    if value == ts_runtime_objectPrototype() || HasProp(value, "LexicalKeys") || isRecord && !value.Extensible
        return false
    cursor := prototype
    while IsObject(cursor) && cursor != ts_runtime_null() {
        if cursor == value
            return false
        cursor := ts_runtime_objectGetPrototype(cursor)
    }
    if isRecord
        value.PrototypeLink := prototype
    else
        ObjSetBase(value, prototype)
    return true
}

ts_runtime_objectHasOwn(value, key) {
    if ts_runtime_isNullish(value)
        throw TypeError("Cannot inspect the properties of null or undefined")
    key := ts_runtime_propertyKey(key)
    if value is ts_runtime_RecordMap
        return value.HasOwnKey(key)
    if (value is Array || Type(value) == "String") && Type(key) == "String" {
        if key == "length"
            return true
        index := ts_runtime_arrayKey(key)
        if index
            return value is Array ? value.Has(index) : index <= StrLen(value)
    }
    if !IsObject(value) || Type(value) == "ts_runtime_BigInt" || Type(value) == "ts_runtime_SymbolValue"
        return false
    if Type(value) == "ts_runtime_RegExp"
        return Type(key) == "String" && key == "lastIndex"
    if Type(key) == "String" && key == "prototype" && ObjHasOwnProp(value, "Prototype")
        return true
    return ObjHasOwnProp(value, ts_runtime_classKey(key))
}

ts_runtime_literalPrototype(record, prototype) {
    if prototype is ts_runtime_RecordMap || prototype == ts_runtime_null()
        ts_runtime_objectSetPrototype(record, prototype)
    return record
}`
