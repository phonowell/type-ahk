export const functionSourceRuntime = `ts_runtime_functionSource(callback, source, constructorKind := 0) {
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
