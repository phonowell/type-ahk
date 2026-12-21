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
    if IsObject(value) && ObjHasOwnProp(value, "ts_runtime_prototypeOverride")
        return value.ts_runtime_prototypeOverride
    if IsObject(value) && ObjHasOwnProp(value, "ts_runtime_callablePrototype")
        return value.ts_runtime_callablePrototype
    if IsObject(value) {
        base := ObjGetBase(value)
        if IsObject(base) && ObjHasOwnProp(base, "ts_runtime_classPrototype")
            return base
        if IsObject(base) && ObjHasOwnProp(base, "ts_runtime_nativePrototype")
            return base.ts_runtime_nativePrototype
        if IsObject(base) && ObjHasOwnProp(base, "ts_runtime_builtinConstructor")
            return base.ts_runtime_builtinConstructor
        if IsObject(base) && ObjHasOwnProp(base, "ts_runtime_sourceBase")
            return base.ts_runtime_sourceBase
    }
    if IsObject(value) && HasMethod(value, "ts_runtime_intrinsicPrototype")
        return value.ts_runtime_intrinsicPrototype()
    if value is Error {
        base := ObjGetBase(value)
        if ObjHasOwnProp(base, "ts_runtime_classPrototype")
            return base
        if ObjHasOwnProp(base, "ts_runtime_builtinPrototype")
            return ts_runtime_errorIntrinsic(base.ts_runtime_builtinPrototype)["prototype"]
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
        return ts_runtime_stringIntrinsic()["prototype"]
    switch Type(value) {
    case "Float": return ts_runtime_scalarIntrinsic("Number")["prototype"]
    case "Integer": return ts_runtime_scalarIntrinsic("Boolean")["prototype"]
    case "String": return ts_runtime_stringIntrinsic()["prototype"]
    case "ts_runtime_BigInt": return ts_runtime_bigintIntrinsic()["prototype"]
    case "ts_runtime_SymbolValue": return ts_runtime_builtInPrototype("Symbol")
    case "Array": return ts_runtime_builtInPrototype("Array")
    case "Func", "Closure", "BoundFunc", "ts_runtime_ReceiverCallable", "ts_runtime_RecordMethod":
        return ts_runtime_builtInPrototype("Function")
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
        prototype := kind == "Function" ? ts_runtime_FunctionPrototype() : ts_runtime_RecordMap()
        prototypes[kind] := prototype
        if kind == "String" || kind == "Boolean" || kind == "Number"
            prototype.ts_runtime_scalarPrototypeKind := kind
        if kind == "Array" || kind == "String" {
            prototype.StoreDescriptor("length", Map("value", Float(0), "writable", kind == "Array",
                "configurable", false, "enumerable", false))
        }
        if kind == "Function"
            ts_runtime_installFunctionPrototype(prototype)
        if kind == "Array" {
            prototype.ArrayIndexWritesObserved := false
            ts_runtime_installArrayPrototype(prototype)
        }
        if kind == "RegExp"
            ts_runtime_installRegExpPrototype(prototype)
        if kind == "BigInt"
            ts_runtime_installNumericLocaleString(prototype, kind)
    }
    return prototypes[kind]
}

ts_runtime_objectSetPrototype(value, prototype) {
    if ts_runtime_isNullish(value)
        throw TypeError("Expected a non-null receiver")
    ts_runtime_requirePrototype(prototype)
    if !ts_runtime_isObjectValue(value)
        return value
    if !ts_runtime_trySetPrototype(value, prototype)
        throw TypeError("Cannot change the object's prototype")
    return value
}

ts_runtime_trySetPrototype(value, prototype) {
    if !ts_runtime_isObjectValue(value)
        throw TypeError("Expected an object receiver")
    ts_runtime_requirePrototype(prototype)
    if Type(value) == "ts_runtime_Proxy"
        return value.Operation("setPrototypeOf", prototype)
    if prototype == ts_runtime_objectGetPrototype(value)
        return true
    isRecord := value is ts_runtime_RecordMap
    if value == ts_runtime_objectPrototype() || HasProp(value, "LexicalKeys") || isRecord && !value.Extensible
        return false
    if !isRecord {
        state := value is Array ? ts_runtime_arrayProperties(value)
            : value is ts_runtime_RegExp ? value.OwnProperties() : ts_runtime_classPropertyState(value)
        if state && !state.Extensible
            return false
    }
    cursor := prototype
    while cursor != ts_runtime_null() {
        if cursor == value
            return false
        if Type(cursor) == "ts_runtime_Proxy"
            break
        cursor := ts_runtime_objectGetPrototype(cursor)
    }
    ts_runtime_installPrototype(value, prototype)
    return true
}

ts_runtime_requirePrototype(prototype) {
    if prototype != ts_runtime_null() && !ts_runtime_isObjectValue(prototype)
        throw TypeError("Expected an object or null prototype")
}

ts_runtime_installPrototype(value, prototype) {
    if value is ts_runtime_RecordMap
        value.PrototypeLink := prototype
    else {
        base := ObjGetBase(value)
        if !ObjHasOwnProp(value, "ts_runtime_prototypeOverride") &&
            (ObjHasOwnProp(base, "ts_runtime_classPrototype") || ObjHasOwnProp(base, "ts_runtime_generatedClass")) &&
            (ObjHasOwnProp(prototype, "ts_runtime_classPrototype") || ObjHasOwnProp(prototype, "ts_runtime_generatedClass")) {
            try {
                ObjSetBase(value, prototype)
                return
            }
        }
        value.DefineProp("ts_runtime_prototypeOverride", {Value: prototype})
    }
}

ts_runtime_prototypeProperty(prototype, key, receiver) {
    while ts_runtime_isObjectValue(prototype) {
        if prototype is ts_runtime_RecordMap
            return prototype.ReadProperty(key, receiver)
        if HasProp(prototype, "ts_runtime_jsTypedArrayName") && ts_runtime_canonicalTypedIndex(key, &index)
            return ts_runtime_validTypedIndex(prototype, index) ? prototype.Read(index) : ts_runtime_undefined()
        descriptor := ts_runtime_ownPropertyDescriptor(prototype, key)
        if descriptor
            return ts_runtime_readDescriptor(descriptor, receiver)
        prototype := ts_runtime_objectGetPrototype(prototype)
    }
    return ts_runtime_undefined()
}

ts_runtime_readDescriptor(descriptor, receiver) {
    if descriptor.Has("value")
        return descriptor["value"]
    getter := descriptor["get"]
    return getter == ts_runtime_undefined() ? getter : ts_runtime_dynamicInvoke(getter, receiver)
}

ts_runtime_readPropertyFrom(owner, key, receiver) {
    if owner is ts_runtime_RecordMap
        return owner.ReadOwn(key, receiver)
    return ts_runtime_readDescriptor(ts_runtime_ownPropertyDescriptor(owner, key), receiver)
}

ts_runtime_inheritedSetter(owner, key) {
    if owner is ts_runtime_RecordMap {
        if owner.Accessors.Has(key) {
            setter := owner.Accessors[key].Set
            return setter != ts_runtime_undefined() ? setter : false
        }
        return !owner.Attributes.Has(key) || owner.Attributes[key].Writable
    }
    descriptor := ts_runtime_ownPropertyDescriptor(owner, key)
    if descriptor.Has("set") {
        setter := descriptor["set"]
        return setter != ts_runtime_undefined() ? setter : false
    }
    return descriptor["writable"]
}

ts_runtime_setOverriddenProperty(object, key, value, receiver) {
    cursor := object
    while ts_runtime_isObjectValue(cursor) {
        if Type(cursor) == "ts_runtime_Proxy"
            return cursor.TrySet(key, value, receiver)
        if HasProp(cursor, "ts_runtime_jsTypedArrayName") && ts_runtime_canonicalTypedIndex(key, &index)
            return ts_runtime_typedIndexSet(cursor, index, value, receiver)
        descriptor := ts_runtime_ownPropertyDescriptor(cursor, key)
        if descriptor {
            if descriptor.Has("set") {
                setter := descriptor["set"]
                if setter == ts_runtime_undefined()
                    return false
                ts_runtime_dynamicInvoke(setter, receiver, value)
                return true
            }
            if !descriptor["writable"]
                return false
            break
        }
        cursor := ts_runtime_objectGetPrototype(cursor)
    }
    return ts_runtime_reflectSetOther(receiver, key, value)
}

ts_runtime_objectHasOwn(value, key) {
    if ts_runtime_isNullish(value)
        throw TypeError("Cannot inspect the properties of null or undefined")
    return !!ts_runtime_ownPropertyDescriptor(value, ts_runtime_propertyKey(key))
}

ts_runtime_literalPrototype(record, prototype) {
    if ts_runtime_isObjectValue(prototype) || prototype == ts_runtime_null()
        ts_runtime_objectSetPrototype(record, prototype)
    return record
}`
