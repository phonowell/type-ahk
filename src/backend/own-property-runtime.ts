export const ownPropertyRuntime = `ts_runtime_ownPropertyDescriptor(receiver, key) {
    if ts_runtime_isNullish(receiver)
        throw TypeError("Cannot inspect the properties of null or undefined")
    if receiver is ts_runtime_RecordData
        return receiver.OwnDescriptor(key)
    if receiver is Map
        return receiver.Has(key) ? ts_runtime_dataDescriptor(receiver[key]) : false
    if receiver is Array {
        descriptor := ts_runtime_arrayOwnDescriptor(receiver, key)
        if descriptor
            return descriptor
    }
    if receiver is ts_runtime_RegExpData {
        descriptor := receiver.OwnDescriptor(key)
        if descriptor
            return descriptor
    }
    if IsObject(receiver) && HasProp(receiver, "ts_runtime_jsTypedArrayName") &&
        ts_runtime_canonicalTypedIndex(key, &position)
        return ts_runtime_validTypedIndex(receiver, position) ? ts_runtime_dataDescriptor(receiver.Read(position)) : false
    if Type(key) == "String" {
        if (key == "length" || key == "name") && (!IsObject(receiver) || !ObjHasOwnProp(receiver, ts_runtime_memberKey(key))) {
            property := ts_runtime_sourceFunctionProperty(receiver, key)
            if !(property is Integer)
                return ts_runtime_dataDescriptor(property, false, false, true)
        }
        index := ts_runtime_arrayKey(key)
        if Type(receiver) == "String" || (receiver is ts_runtime_StringValue && ObjHasOwnProp(receiver, "Value")) {
            text := Type(receiver) == "String" ? receiver : receiver.Value
            if key == "length"
                return ts_runtime_dataDescriptor(Float(StrLen(text)), false, false, false)
            if index && index <= StrLen(text)
                return ts_runtime_dataDescriptor(SubStr(text, index, 1), false, true, false)
        }
    }
    if !ts_runtime_isObjectValue(receiver)
        return false
    if key == "prototype" && ObjHasOwnProp(receiver, "ts_runtime_sourceConstructor")
        return ts_runtime_dataDescriptor(ts_runtime_sourcePrototype(receiver), !ObjHasOwnProp(receiver, "ts_runtime_prototypeLocked"), false, false)
    if key == "prototype" && ObjHasOwnProp(receiver, "Prototype")
        return ts_runtime_dataDescriptor(receiver.Prototype, false, false, false)
    member := ts_runtime_memberKey(key)
    if !ObjHasOwnProp(receiver, member)
        return false
    native := receiver.GetOwnPropDesc(member)
    stored := ts_runtime_classStoredDescriptor(receiver, member)
    if stored {
        descriptor := stored.Clone()
        if descriptor.Has("value") && descriptor["writable"]
            descriptor["value"] := native.Value
        return descriptor
    }
    if member == "ts_runtime_constructorMember" && ObjHasOwnProp(receiver, "ts_runtime_classPrototype") && native.HasOwnProp("Value")
        return ts_runtime_dataDescriptor(native.Value, true, false, true)
    if native.HasOwnProp("Value")
        return ts_runtime_dataDescriptor(native.Value)
    if native.HasOwnProp("Call")
        return ts_runtime_dataDescriptor(ts_runtime_methodFunction(receiver, native.Call), true, false)
    return Map("get", native.HasOwnProp("Get") ? ts_runtime_methodFunction(receiver, native.Get) : ts_runtime_undefined(),
        "set", native.HasOwnProp("Set") ? ts_runtime_methodFunction(receiver, native.Set) : ts_runtime_undefined(),
        "enumerable", false, "configurable", true)
}

ts_runtime_dataDescriptor(value, writable := true, enumerable := true, configurable := true) {
    return Map("value", value, "writable", writable, "enumerable", enumerable, "configurable", configurable)
}

ts_runtime_propertyIsEnumerable(receiver, key := unset, extra*) {
    return ts_runtime_ownEnumerable(receiver, ts_runtime_propertyKey(key ?? ts_runtime_undefined()))
}

ts_runtime_ownEnumerable(receiver, key) {
    if receiver is ts_runtime_RecordData && Type(receiver) != "ts_runtime_Proxy"
        return receiver.HasOwnKey(key) && receiver.IsEnumerable(key)
    descriptor := ts_runtime_ownPropertyDescriptor(receiver, key)
    return descriptor ? descriptor["enumerable"] : false
}`
