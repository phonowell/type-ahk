export const ownPropertyRuntime = `ts_runtime_ownPropertyDescriptor(receiver, key) {
    if ts_runtime_isNullish(receiver)
        throw TypeError("Cannot inspect the properties of null or undefined")
    if receiver is ts_runtime_RecordMap
        return receiver.OwnDescriptor(key)
    if receiver is Map
        return receiver.Has(key) ? ts_runtime_dataDescriptor(receiver[key]) : false
    if Type(key) == "String" {
        index := ts_runtime_arrayKey(key)
        if receiver is Array {
            if key == "length"
                return ts_runtime_dataDescriptor(Float(receiver.Length), true, false, false)
            if index && receiver.Has(index)
                return ts_runtime_dataDescriptor(receiver[index])
        }
        if Type(receiver) == "String" || Type(receiver) == "ts_runtime_BoxedString" {
            text := Type(receiver) == "String" ? receiver : receiver.Value
            if key == "length"
                return ts_runtime_dataDescriptor(Float(StrLen(text)), false, false, false)
            if index && index <= StrLen(text)
                return ts_runtime_dataDescriptor(SubStr(text, index, 1), false, true, false)
        }
        if Type(receiver) == "ts_runtime_RegExp" && key == "lastIndex"
            return ts_runtime_dataDescriptor(receiver.LastIndex, true, false, false)
        if IsObject(receiver) && HasProp(receiver, "ts_runtime_jsTypedArrayName") && index && index <= receiver.Count
            return ts_runtime_dataDescriptor(receiver.Read(index - 1))
    }
    if !ts_runtime_isObjectValue(receiver)
        return false
    if key == "prototype" && ObjHasOwnProp(receiver, "ts_runtime_sourceConstructor")
        return ts_runtime_dataDescriptor(ts_runtime_sourcePrototype(receiver), true, false, false)
    if key == "prototype" && ObjHasOwnProp(receiver, "Prototype")
        return ts_runtime_dataDescriptor(receiver.Prototype, false, false, false)
    member := ts_runtime_classKey(key)
    if !ObjHasOwnProp(receiver, member)
        return false
    native := receiver.GetOwnPropDesc(member)
    if native.HasOwnProp("Value")
        return ts_runtime_dataDescriptor(native.Value)
    if native.HasOwnProp("Call")
        return ts_runtime_dataDescriptor(ts_runtime_classMethodValue(receiver, member, native), true, false)
    return Map("get", native.HasOwnProp("Get") ? ts_runtime_receiverFunction(native.Get) : ts_runtime_undefined(),
        "set", native.HasOwnProp("Set") ? ts_runtime_receiverFunction(native.Set) : ts_runtime_undefined(),
        "enumerable", false, "configurable", true)
}

ts_runtime_dataDescriptor(value, writable := true, enumerable := true, configurable := true) {
    return Map("value", value, "writable", writable, "enumerable", enumerable, "configurable", configurable)
}

ts_runtime_propertyIsEnumerable(receiver, key := unset, extra*) {
    return ts_runtime_ownEnumerable(receiver, ts_runtime_propertyKey(key ?? ts_runtime_undefined()))
}

ts_runtime_ownEnumerable(receiver, key) {
    if receiver is ts_runtime_RecordMap
        return receiver.HasOwnKey(key) && receiver.IsEnumerable(key)
    descriptor := ts_runtime_ownPropertyDescriptor(receiver, key)
    return descriptor ? descriptor["enumerable"] : false
}`
