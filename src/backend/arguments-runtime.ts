export const argumentsRuntime = `ts_runtime_argumentsObject(values) {
    static iterator := ts_runtime_builtInPrototype("Array")["values"]
    static forbidden := ts_runtime_throwTypeErrorIntrinsic()
    result := ts_runtime_RecordMap()
    result.ts_runtime_argumentsObject := true
    for index, value in values
        result.SetData(String(index - 1), value)
    ts_runtime_intrinsicProperty(result, "length", Float(values.Length), true, true)
    ts_runtime_intrinsicProperty(result, ts_runtime_wellKnownSymbol("iterator"), iterator, true, true)
    result.StoreDescriptor("callee", Map("get", forbidden, "set", forbidden, "enumerable", false, "configurable", false))
    return result
}`
