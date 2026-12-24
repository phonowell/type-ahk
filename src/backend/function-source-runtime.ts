function functionSource(prototypes: boolean) {
  return `ts_runtime_functionSource(callback, source, constructorKind, length, label) {
    ts_runtime_functionArity(callback, length, label)
    if constructorKind && !ObjHasOwnProp(callback, "ts_runtime_sourceConstructor")${prototypes ? ' {' : ''}
        callback.DefineProp("ts_runtime_sourceConstructor", {Value: constructorKind})${prototypes ? `
        prototype := ts_runtime_RecordMap()
        ts_runtime_intrinsicProperty(prototype, "constructor", callback)
        callback.DefineProp("ts_runtime_sourcePrototypeValue", {Value: prototype})
    }` : ''}
    if Type(source) != "Integer" && !ObjHasOwnProp(callback, "ts_runtime_sourceText") {
        if source is Array {
            text := ""
            for chunk in source
                text .= chunk
            source := text
        }
        callback.DefineProp("ts_runtime_sourceText", {Value: source})
    }
    return callback
}

ts_runtime_nativeMethodSource(home, key, slot, length, label, source) {
    descriptor := home.GetOwnPropDesc(key)
    prefix := slot == "Get" ? "get " : slot == "Set" ? "set " : ""
    ts_runtime_functionSource(descriptor.%slot%, source, 0, length, ts_runtime_functionDisplayName(label, prefix))
}`

}

export const functionSourceRuntime = functionSource(true)
export const functionMetadata = functionSource(false)

export const functionArityRuntime = `ts_runtime_functionArity(callback, length, label := unset) {
    if !ObjHasOwnProp(callback, "ts_runtime_functionArity")
        callback.DefineProp("ts_runtime_functionArity", {Value: length})
    if IsSet(label) && !ObjHasOwnProp(callback, "ts_runtime_functionName")
        callback.DefineProp("ts_runtime_functionName", {Value: ts_runtime_functionDisplayName(label)})
    return callback
}

ts_runtime_functionDisplayName(key, prefix := "") {
    if Type(key) == "ts_runtime_SymbolValue"
        key := key.Description == ts_runtime_undefined() ? "" : "[" . key.Description . "]"
    return prefix . key
}

ts_runtime_sourceFunctionSlot(key) {
    return Type(key) != "String" ? "" : key == "length" ? "ts_runtime_functionArity"
        : key == "name" ? "ts_runtime_functionName" : ""
}

ts_runtime_sourceFunctionProperty(callback, key) {
    if !IsObject(callback) || (slot := ts_runtime_sourceFunctionSlot(key)) == ""
        return false
    if ObjHasOwnProp(callback, slot)
        return callback.%slot%
    if callback is ts_runtime_ReceiverCallable
        return ts_runtime_sourceFunctionProperty(callback.Callback, key)
    return false
}`

export const functionToStringRuntime = `ts_runtime_functionToString(callback, *) {
    if !ts_runtime_canStringifyFunction(callback)
        throw TypeError("Expected a function receiver")
    if callback is ts_runtime_ReceiverCallable && !ObjHasOwnProp(callback, "ts_runtime_sourceText")
        callback := callback.Callback
    return ObjHasOwnProp(callback, "ts_runtime_sourceText") ? callback.ts_runtime_sourceText
        : "function () { [native code] }"
}

ts_runtime_canStringifyFunction(value) {
    switch Type(value) {
    case "ts_runtime_Proxy": return value.Callable
    case "Func", "Closure", "BoundFunc", "Class", "ts_runtime_RecordMethod", "ts_runtime_ReceiverCallable":
        return true
    default:
        return IsObject(value) && (HasProp(value, "Prototype") || value is Map) && HasMethod(value, "Call")
    }
}`
