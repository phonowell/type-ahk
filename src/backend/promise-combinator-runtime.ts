export const promiseCombinatorRuntime = `ts_runtime_promiseWithResolvers(extra*) {
    promise := ts_runtime_Promise()
    return ts_runtime_RecordMap("promise", promise, "resolve", resolve, "reject", reject)

    resolve(value := unset, *) {
        promise.Resolve(value ?? ts_runtime_undefined())
        return ts_runtime_undefined()
    }

    reject(value := unset, *) {
        promise.Reject(value ?? ts_runtime_undefined())
        return ts_runtime_undefined()
    }
}

ts_runtime_promiseAny(source := unset, extra*) {
    return ts_runtime_competePromises(source ?? ts_runtime_undefined(), true)
}

ts_runtime_promiseRace(source := unset, extra*) {
    return ts_runtime_competePromises(source ?? ts_runtime_undefined(), false)
}

ts_runtime_competePromises(source, firstFulfilled) {
    promise := ts_runtime_Promise()
    rejected := []
    remaining := 1
    try {
        iterator := ts_runtime_syncIterator(source)
        Loop {
            item := iterator.Next()
            if ts_runtime_iteratorDone(item)
                break
            candidate := ts_runtime_iteratorValue(item)
            rejected.Push(ts_runtime_undefined())
            remaining++
            ts_runtime_promiseResolve(candidate).Subscribe(settle.Bind(rejected.Length))
        }
        remaining--
        if firstFulfilled && !remaining
            rejectAll()
    } catch Any as error
        promise.Reject(error)
    return promise

    settle(index, state, value) {
        if state == 1 || !firstFulfilled {
            promise.Settle(state, value)
            return
        }
        rejected[index] := value
        remaining--
        if !remaining
            rejectAll()
    }

    rejectAll() {
        promise.Reject(ts_runtime_AggregateError(rejected))
    }
}`
