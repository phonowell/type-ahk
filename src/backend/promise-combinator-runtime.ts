export const promiseCombinatorRuntime = `ts_runtime_promiseCombine(method, constructor, source) {
    capability := ts_runtime_newPromiseCapability(constructor)
    values := []
    remaining := 1
    try {
        resolve := ts_runtime_dynamicRead(constructor, "resolve")
        if ts_runtime_typeOf(resolve) != "function"
            throw TypeError("Promise combinator requires a callable resolve method")
        if ts_runtime_isNullish(source)
            throw TypeError("Expected a synchronous iterable")
        factory := ts_runtime_dynamicRead(source, ts_runtime_wellKnownSymbol("iterator"))
        iterator := ts_runtime_ProtocolIterator(ts_runtime_iteratorResult(ts_runtime_dynamicInvoke(factory, source)))
        Loop {
            step := iterator.Next()
            if ts_runtime_iteratorDone(step)
                break
            input := ts_runtime_iteratorValue(step)
            try {
                candidate := ts_runtime_dynamicInvoke(resolve, constructor, input)
                then := ts_runtime_dynamicRead(candidate, "then")
                if method == "race" {
                    ts_runtime_dynamicInvoke(then, candidate, capability.Resolve, capability.Reject)
                    continue
                }
                values.Push(ts_runtime_undefined())
                remaining += 1
                entry := {Index: values.Length, Called: false}
                fulfilled := method == "any" ? capability.Resolve : ts_runtime_promiseResolver(settle.Bind(entry, true))
                rejected := method == "all" ? capability.Reject : ts_runtime_promiseResolver(settle.Bind(entry, false))
                ts_runtime_dynamicInvoke(then, candidate, fulfilled, rejected)
            } catch Any as error {
                try iterator.Close()
                throw error
            }
        }
        remaining -= 1
        if !remaining && method != "race"
            complete()
    } catch Any as error
        ts_runtime_dynamicInvoke(capability.Reject, ts_runtime_undefined(), error)
    return capability.Promise

    settle(entry, fulfilled, value := unset, *) {
        if entry.Called
            return ts_runtime_undefined()
        entry.Called := true
        value := value ?? ts_runtime_undefined()
        if method == "allSettled"
            value := fulfilled ? ts_runtime_RecordMap("status", "fulfilled", "value", value)
                : ts_runtime_RecordMap("status", "rejected", "reason", value)
        values[entry.Index] := value
        remaining -= 1
        if !remaining
            complete()
        return ts_runtime_undefined()
    }

    complete() {
        if method == "any"
            ts_runtime_dynamicInvoke(capability.Reject, ts_runtime_undefined(), ts_runtime_AggregateError(values))
        else
            ts_runtime_dynamicInvoke(capability.Resolve, ts_runtime_undefined(), values)
    }
}`
