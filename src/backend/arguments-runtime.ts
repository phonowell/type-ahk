export const argumentsRuntime = `ts_runtime_argumentsObject(values) {
    static iterator := ts_runtime_IntrinsicFunction("values", 0.0, ts_runtime_argumentsValues, false, true)
    static forbidden := ts_runtime_IntrinsicFunction("", 0.0, ts_runtime_forbiddenArgumentsProperty)
    result := ts_runtime_RecordMap()
    result.ts_runtime_argumentsObject := true
    for index, value in values
        result.SetData(String(index - 1), value)
    ts_runtime_intrinsicProperty(result, "length", Float(values.Length), true, true)
    ts_runtime_intrinsicProperty(result, ts_runtime_wellKnownSymbol("iterator"), iterator, true, true)
    result.StoreDescriptor("callee", Map("get", forbidden, "set", forbidden, "enumerable", false, "configurable", false))
    return result
}

ts_runtime_forbiddenArgumentsProperty(*) {
    throw TypeError("Strict arguments.callee is inaccessible")
}

ts_runtime_argumentsValues(receiver, *) => ts_runtime_ArgumentsIterator(receiver)

class ts_runtime_ArgumentsIterator {
    __New(receiver, *) {
        if !ts_runtime_isObjectValue(receiver)
            throw TypeError("Expected an object receiver")
        this.Receiver := receiver
        this.Index := 0
        this.Finished := false
    }

    Next(*) {
        index := this.Index
        if this.Finished || index >= ts_runtime_toInteger(ts_runtime_dynamicRead(this.Receiver, "length"))
            return this.Close()
        this.Index += 1
        value := ts_runtime_dynamicRead(this.Receiver, String(index))
        return Map("done", false, "value", value)
    }

    Close(value := unset) {
        this.Finished := true
        return Map("done", true, "value", value ?? ts_runtime_undefined())
    }
}`
