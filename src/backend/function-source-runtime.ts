export const functionSourceRuntime = `ts_runtime_functionSource(callback, source, constructorKind, length) {
    ts_runtime_functionArity(callback, length)
    if constructorKind && !ObjHasOwnProp(callback, "ts_runtime_sourceConstructor")
        callback.DefineProp("ts_runtime_sourceConstructor", {Value: constructorKind})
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
}`

export const functionArityRuntime = `ts_runtime_functionArity(callback, length) {
    if !ObjHasOwnProp(callback, "ts_runtime_functionArity")
        callback.DefineProp("ts_runtime_functionArity", {Value: length})
    return callback
}

ts_runtime_sourceFunctionLength(callback) {
    if !IsObject(callback)
        return false
    if ObjHasOwnProp(callback, "ts_runtime_functionArity")
        return callback.ts_runtime_functionArity
    if callback is ts_runtime_ReceiverCallable
        return ts_runtime_sourceFunctionLength(callback.Callback)
    return false
}

ts_runtime_nativeMethodArity(home, key, slot, length) {
    descriptor := home.GetOwnPropDesc(key)
    ts_runtime_functionArity(descriptor.%slot%, length)
}`

export const functionToStringRuntime = `ts_runtime_functionToString(callback, *) {
    if !ts_runtime_canStringifyFunction(callback)
        throw TypeError("Expected a function receiver")
    return ObjHasOwnProp(callback, "ts_runtime_sourceText") ? callback.ts_runtime_sourceText
        : "function () { [native code] }"
}

ts_runtime_canStringifyFunction(value) {
    switch Type(value) {
    case "Func", "Closure", "BoundFunc", "Class", "ts_runtime_RecordMethod", "ts_runtime_ReceiverCallable":
        return true
    default:
        return IsObject(value) && (HasProp(value, "Prototype") || value is Map) && HasMethod(value, "Call")
    }
}`
